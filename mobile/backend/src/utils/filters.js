const POSTGREST_OPERATORS = {
  eq: '=',
  neq: '<>',
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
  like: 'LIKE',
  ilike: 'ILIKE',
};

function parseFilterValue(rawValue) {
  const value = String(rawValue);
  const dotIndex = value.indexOf('.');

  if (dotIndex === -1) {
    return { operator: '=', value };
  }

  const operatorKey = value.slice(0, dotIndex);
  const operator = POSTGREST_OPERATORS[operatorKey];

  if (!operator) {
    return null;
  }

  return {
    operator,
    value: value.slice(dotIndex + 1),
  };
}

function buildWhereClause(query, allowedFilters, startIndex = 1) {
  const conditions = [];
  const invalidFilters = [];
  const values = [];
  let index = startIndex;

  for (const [key, rawValue] of Object.entries(query)) {
    if (!Object.prototype.hasOwnProperty.call(allowedFilters, key)) {
      continue;
    }

    const parsed = parseFilterValue(rawValue);
    if (!parsed) {
      invalidFilters.push(key);
      continue;
    }

    conditions.push(`${allowedFilters[key]} ${parsed.operator} $${index}`);
    values.push(parsed.value);
    index += 1;
  }

  return {
    clause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    invalidFilters,
    values,
    nextIndex: index,
  };
}

function parsePositiveInt(value, fallback, max) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.min(parsed, max);
}

module.exports = {
  buildWhereClause,
  parsePositiveInt,
};
