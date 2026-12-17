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
          aria-label={category.label}
          className={`division-tab ${activeCategoryId === category.id ? 'active' : ''}`}
          onClick={() => onSelect(category.id)}
        >
          <span className="division-tab-label-desktop" aria-hidden="true">{category.label}</span>
          <span className="division-tab-label-mobile" aria-hidden="true">
            {category.label.replace(/^División/, 'Div')}
          </span>
        </button>
      ))}
    </div>
  );
}
