export const MINIMUM_DIVISION_PARTICIPANTS = 3;

export function getDivisionCategories(rows = []) {
  const divisions = [...new Set(
    rows
      .filter(row => row.division !== undefined && row.division !== null)
      .map(row => row.division)
  )].sort((a, b) => a - b);
  const hasWomanField = rows.some(row => Object.prototype.hasOwnProperty.call(row, 'woman'));

  return divisions.flatMap(division => {
    const divisionRows = rows.filter(row => row.division === division);
    if (divisionRows.length < MINIMUM_DIVISION_PARTICIPANTS) return [];

    const categories = [
      {
        id: `division-${division}`,
        division,
        label: `División ${division}`,
        womenOnly: false
      }
    ];

    const womenCount = divisionRows.filter(row => row.woman === true).length;
    if (hasWomanField && womenCount >= MINIMUM_DIVISION_PARTICIPANTS) {
      categories.push({
        id: `division-${division}-women`,
        division,
        label: `División ${division} mujeres`,
        womenOnly: true
      });
    }

    return categories;
  });
}

export function getDivisionRows(rows = [], category) {
  if (!category) return rows;

  const divisionRows = rows.filter(row => (
    row.division === category.division
    && (!category.womenOnly || row.woman === true)
  ));

  if (!category.womenOnly) return divisionRows;

  return divisionRows
    .map(row => {
      const stages = Array.isArray(row.woman_stages) ? row.woman_stages : [];

      return {
        ...row,
        totalPoints: stages.reduce((total, score) => total + score, 0),
        stages
      };
    })
    .sort((left, right) => (
      right.totalPoints - left.totalPoints
      || left.username.localeCompare(right.username, undefined, { sensitivity: 'base' })
    ));
}
