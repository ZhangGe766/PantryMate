// output.date = local today + DAYS, as YYYY-MM-DD
var d = new Date(Date.now() + Number(DAYS) * 86400000);
function p(x) { return (x < 10 ? '0' : '') + x; }
output.date = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
