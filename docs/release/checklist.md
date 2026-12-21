# Release checklist

Nothing here has been done. Every step publishes something or uses your accounts, so each one is yours
to run or approve. The order matters: later steps need the addresses from earlier ones.

## 1. Push the code

The GitHub repository is public and empty, so this makes the code public.

```shell
git push -u origin main
```

## 2. Host the three sites

Each needs its **own hostname** over HTTPS. On one shared address, browsers treat them as one site.
Cloudflare Pages or Netlify both read the `_headers` files. Upload `sites/registry`, `sites/landlord` and
`sites/checker` as three separate sites, with no build command.

After the first upload gives you the addresses, point the checker at its partners:

```shell
node scripts/set-partners.mjs https://<registry host>/ https://<landlord host>/
```

If you deploy the [judge proxy](../../proxy/README.md), do it now and run `set-judge-proxy.mjs` too.
Rebuild the checker's network (command in the [checker's README](../../sites/checker/README.md), without
`--check`), run `npm test`, commit, and upload the checker again.

Then run the conformance check on all three hosted addresses, without `--local-site`. The https warning
should be gone.

## 3. Publish the arbiter

Its own repository, from this one's history. Create an empty public repository named `rental-arbiter`, then:

```shell
git subtree split --prefix=packages/rental-arbiter -b arbiter-release
git push git@github.com:alexwangdev/rental-arbiter.git arbiter-release:main
```

Then npm. The name `rental-arbiter` was free on 21 December 2026.

```shell
cd packages/rental-arbiter
npm login
npm publish --dry-run
npm publish
```

A published version cannot be changed, and npm limits unpublishing. Read the dry run's file list first.

## 4. Get listed

- Open the pull request in [agentic-websites-pr.md](agentic-websites-pr.md).
- Register with NANDA: [nanda.md](nanda.md). It needs a decision from you.

## 5. Tell people

- [outreach.md](outreach.md): one Discord post and three messages to site owners.
- [tester-kit.md](tester-kit.md): can start before hosting, in person on your own computer.
