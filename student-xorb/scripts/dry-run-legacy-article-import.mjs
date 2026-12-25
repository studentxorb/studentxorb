#!/usr/bin/env node
// Read-only preflight for the three legacy JSON articles. This script does not
// connect to Supabase, emit article content, write files, or import data.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const input = resolve(process.cwd(), 'data/articles.json');
const expectedIds = ['1', '2', '3'];
const requiredTextFields = ['title', 'category', 'author', 'readTime', 'imageUrl', 'content'];
const expectedSourceFields = [
  'id', 'title', 'category', 'author', 'authorBio', 'readTime',
  'imageUrl', 'excerpt', 'content', 'status',
];
const optionalSourceFields = ['slug', 'publicationDate'];

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

try {
  const articles = JSON.parse(await readFile(input, 'utf8'));
  if (!Array.isArray(articles)) throw new Error('Expected data/articles.json to contain an array.');

  const seenIds = new Set();
  const report = articles.map((article) => {
    const errors = [];
    const isRecord = article !== null && typeof article === 'object' && !Array.isArray(article);
    const id = isRecord && typeof article.id === 'string' ? article.id : '';
    const keys = isRecord ? Object.keys(article).sort() : [];
    const allowedKeys = new Set([...expectedSourceFields, ...optionalSourceFields]);
    if (!isRecord) errors.push('article must be a JSON object');
    if (!expectedIds.includes(id)) errors.push('unexpected legacy route id');
    if (seenIds.has(id)) errors.push('duplicate legacy route id');
    seenIds.add(id);
    for (const field of expectedSourceFields) {
      if (!Object.hasOwn(article ?? {}, field)) errors.push(`missing source field ${field}`);
    }
    for (const field of ['id', ...requiredTextFields, 'authorBio', 'excerpt', 'status']) {
      if (typeof article?.[field] !== 'string') errors.push(`invalid ${field} source type`);
    }
    const unexpectedFields = keys.filter((field) => !allowedKeys.has(field));
    if (unexpectedFields.length) errors.push('unmapped source fields are present');
    if (article?.status !== 'published') errors.push('legacy article is not explicitly published');
    for (const field of requiredTextFields) {
      if (typeof article?.[field] !== 'string' || !article[field].trim()) errors.push(`missing ${field}`);
    }
    for (const field of ['authorBio', 'excerpt']) {
      if (typeof article?.[field] !== 'string') errors.push(`invalid ${field} source value`);
    }
    const hasStoredSlug = typeof article?.slug === 'string' && article.slug.trim().length > 0;
    if (hasStoredSlug) errors.push('legacy source contains a slug; verify provenance before import');
    if (Object.hasOwn(article ?? {}, 'slug') && article.slug !== null && typeof article.slug !== 'string') errors.push('invalid slug source type');
    if (Object.hasOwn(article ?? {}, 'publicationDate') && article.publicationDate !== null
      && (typeof article.publicationDate !== 'string' || Number.isNaN(Date.parse(article.publicationDate)))) {
      errors.push('invalid publicationDate source value');
    }

    const snapshot = canonicalJson(article);
    return {
      legacyRouteId: id,
      plannedPublicPath: `/articles/${id}`,
      explicitPublishedStatus: article?.status === 'published',
      hasStoredSlug,
      sourceHasPublicationDate: Boolean(article?.publicationDate),
      sourceFields: keys,
      sha256: createHash('sha256').update(snapshot).digest('hex'),
      errors,
    };
  });

  const missingIds = expectedIds.filter((id) => !seenIds.has(id));
  const failures = report.reduce((count, item) => count + item.errors.length, 0) + missingIds.length;
  console.log(JSON.stringify({
    mode: 'dry-run-only; no database connection or writes',
    input: 'data/articles.json',
    expectedArticleCount: expectedIds.length,
    observedArticleCount: articles.length,
    missingLegacyRouteIds: missingIds,
    writePerformed: false,
    databaseConnectionAttempted: false,
    records: report,
    pass: failures === 0 && articles.length === expectedIds.length,
  }, null, 2));
  if (failures !== 0 || articles.length !== expectedIds.length) process.exitCode = 1;
} catch (error) {
  console.error(`Legacy import preflight failed: ${error instanceof Error ? error.message : 'unknown error'}`);
  process.exitCode = 1;
}
