export default function DivisionTabs({ categories, activeCategoryId, onSelect }) {
  if (categories.length === 0) return null;

  return (
    <div className="division-tabs" role="tablist" aria-label="Divisiones">
      {categories.map(category => (
        <button
          key={category.id}
          type="button"
          role="tab"
          aria-selected={activeCategoryId === category.id}
          className={`division-tab ${activeCategoryId === category.id ? 'active' : ''}`}
          onClick={() => onSelect(category.id)}
        >
          {category.label}
        </button>
      ))}
    </div>
  );
}
