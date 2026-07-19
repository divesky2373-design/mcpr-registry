function normalizeFilter(value) {
  return typeof value === 'string' ? value.toLowerCase() : '';
}

export function searchPackages(index, filters = {}) {
  const query = normalizeFilter(filters.query);
  const tag = normalizeFilter(filters.tag);
  const category = normalizeFilter(filters.category);
  const results = [];

  for (const [name, pkg] of Object.entries(index.packages)) {
    const card = pkg.versions[pkg.latest]?.card;
    if (!card) continue;

    const tags = (card.tags || []).map((value) => value.toLowerCase());
    const matchesQuery =
      !query ||
      card.name.toLowerCase().includes(query) ||
      card.title.toLowerCase().includes(query) ||
      card.description.toLowerCase().includes(query) ||
      tags.some((value) => value.includes(query));
    const matchesTag = !tag || tags.includes(tag);
    const matchesCategory = !category || card.category.toLowerCase() === category;

    if (!matchesQuery || !matchesTag || !matchesCategory) continue;

    results.push({
      name,
      title: card.title,
      description: card.description,
      version: card.version,
      category: card.category,
      tags: card.tags,
      install: card.runtime?.install,
      transport: card.runtime?.transport,
      tools: (card.capabilities?.tools || []).map((tool) => tool.name),
      downloads: pkg.stats.downloads,
      rating: pkg.stats.rating,
    });
  }

  return results;
}
