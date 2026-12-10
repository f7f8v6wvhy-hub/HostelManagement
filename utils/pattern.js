// Safe case-insensitive pattern for search text.
module.exports = (text) => new RegExp(String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
