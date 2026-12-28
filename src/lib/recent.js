const KEY = 'farecompare.recent';

export function readRecent() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved.filter((s) => s?.origins?.length && s?.destinations?.length) : [];
  } catch {
    return [];
  }
}

const route = (s) => [s.origins, s.destinations].map((list) => list.map((p) => p.iata).join('~')).join('>');

export function saveRecent(search) {
  const next = [search, ...readRecent().filter((s) => route(s) !== route(search))].slice(0, 4);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private browsing can refuse storage; recent searches are a convenience only.
  }
}
