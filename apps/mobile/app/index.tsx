import { Redirect } from 'expo-router';
import { Loading } from '../src/components/ui';
import { useAuth } from '../src/lib/auth';

export default function Index() {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  return <Redirect href={session ? '/(tabs)' : '/welcome'} />;
}
