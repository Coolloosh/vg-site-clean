#!/usr/bin/env node
// Publish photos/audio from the Drive "Publish" folder to the site's media storage.
// Owner guide: docs/media-publishing.md. Examples:
//   node scripts/media-publish.mjs --source "local:$HOME/Library/CloudStorage/GoogleDrive-<you>/My Drive/VG Website/Publish" --dry-run
//   node scripts/media-publish.mjs --source drive:<folderId> --storage blob
//   node scripts/media-publish.mjs --rollback list
import { USAGE, parseArgs, runPublish } from './media/publish.mjs';

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`${err.message}\n\n${USAGE}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  const res = await runPublish(opts);
  if (res.failures?.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`\n✗ media:publish failed: ${err.message}`);
  if (process.env.DEBUG) console.error(err.stack);
  process.exit(1);
});
