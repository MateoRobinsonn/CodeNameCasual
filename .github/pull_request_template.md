## What changed

## Why

## How it was tested
- [ ] `npm run check` passes locally (lint, types, DB tests, page smoke tests)
- [ ] Checked on a narrow Android screen and a laptop
- [ ] New migration? Explained in the PR and tested with `npm run test:db`

## Risk
- [ ] Touches payments, stock, orders or buyer data
- [ ] Needs new environment variables or Supabase dashboard changes
