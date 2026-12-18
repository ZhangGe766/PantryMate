import { classifyExpiry, compareByExpiry, localDate, type Urgency } from '../domain/urgency.js';
import { AppError, notFound } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import type { InventoryItem, Repository } from '../repo/types.js';
import { ProfileSchema, type ItemCreate, type ItemUpdate, type Profile } from '../schemas/index.js';

export interface ItemView extends InventoryItem {
  urgency: Urgency;
  daysLeft: number | null;
}

export interface Dashboard {
  today: string;
  timezone: string;
  counts: Record<Urgency, number>;
  items: ItemView[];
}

export class ProfileService {
  /** Per-user queue so concurrent PUTs cannot overwrite each other (read-merge-write). */
  private queues = new Map<string, Promise<unknown>>();

  constructor(private repo: Repository) {}

  async get(userId: string): Promise<Profile> {
    return (await this.repo.getProfile(userId)) ?? ProfileSchema.parse({});
  }

  async update(userId: string, patch: Partial<Profile>): Promise<Profile> {
    const prev = this.queues.get(userId) ?? Promise.resolve();
    const next = prev
      .catch(() => undefined)
      .then(async () => {
        const current = await this.get(userId);
        return this.repo.saveProfile(userId, ProfileSchema.parse({ ...current, ...patch }));
      });
    this.queues.set(userId, next);
    try {
      return await next;
    } finally {
      if (this.queues.get(userId) === next) this.queues.delete(userId);
    }
  }
}

export class InventoryService {
  constructor(
    private repo: Repository,
    private profiles: ProfileService,
    private now: () => Date = () => new Date(),
  ) {}

  /** "Today" in the user's own time zone (ADR-014). */
  async todayFor(userId: string, override?: string): Promise<{ today: string; timezone: string }> {
    const { timezone } = await this.profiles.get(userId);
    return { today: override ?? localDate(this.now(), timezone), timezone };
  }

  view(item: InventoryItem, today: string): ItemView {
    return { ...item, ...classifyExpiry(item.expiryDate, today) };
  }

  async list(
    userId: string,
    opts: { status: 'active' | 'consumed' | 'discarded' | 'all'; zone?: string; today?: string },
  ): Promise<Dashboard> {
    const { today, timezone } = await this.todayFor(userId, opts.today);
    const items = (await this.repo.listItems(userId))
      .filter((i) => opts.status === 'all' || i.status === opts.status)
      .filter((i) => !opts.zone || i.zone === opts.zone)
      .sort(compareByExpiry)
      .map((i) => this.view(i, today));
    const counts: Record<Urgency, number> = { expired: 0, expiring_soon: 0, fresh: 0, no_date: 0 };
    // Urgency counts only describe active stock: consumed/discarded items are history.
    for (const i of items) if (i.status === 'active') counts[i.urgency] += 1;
    return { today, timezone, counts, items };
  }

  async get(userId: string, id: string): Promise<ItemView> {
    const item = await this.repo.getItem(userId, id);
    if (!item) throw notFound('Item');
    const { today } = await this.todayFor(userId);
    return this.view(item, today);
  }

  async create(userId: string, input: ItemCreate): Promise<ItemView> {
    const ts = this.now().toISOString();
    const item: InventoryItem = { ...input, id: newId(), userId, status: 'active', createdAt: ts, updatedAt: ts };
    await this.repo.insertItem(item);
    const { today } = await this.todayFor(userId);
    return this.view(item, today);
  }

  async update(userId: string, id: string, patch: ItemUpdate): Promise<ItemView> {
    const existing = await this.repo.getItem(userId, id);
    if (!existing) throw notFound('Item');
    if (existing.status !== 'active' && patch.status === undefined) {
      throw new AppError(409, 'ITEM_CLOSED', 'Consumed or discarded items cannot be edited');
    }
    const updated = await this.repo.updateItem(userId, id, { ...patch, updatedAt: this.now().toISOString() });
    const { today } = await this.todayFor(userId);
    return this.view(updated!, today);
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!(await this.repo.deleteItem(userId, id))) throw notFound('Item');
  }

  /** Active items, nearest expiry first — input to the recipe engine. */
  async activeItems(userId: string): Promise<ItemView[]> {
    return (await this.list(userId, { status: 'active' })).items;
  }
}
