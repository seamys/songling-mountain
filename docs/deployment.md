# GitHub Pages deployment

The public game stays at [seamys.github.io/songling-play](https://seamys.github.io/songling-play/). The source repository builds the game. The separate [site repository](https://github.com/seamys/songling-play) serves its `main` branch from the root with GitHub Pages. Treat that repository as a generated release. Make changes in the source repository.

## Release path

1. A push to `main` triggers [Check and publish game](../.github/workflows/ci.yml). Pull requests and manual runs cannot publish. Manual runs also run the longer Chromium suite.
2. The verification job installs the locked dependencies, runs `npm run check` and uploads the checked `dist/` artifact. The site verifier compares every asset and the script with their SHA-256 version strings and rejects unexpected files. The offline edition stays out of the site.
3. A separate runner downloads that artifact without running project code. It checks the source revision, prepares a complete replacement of the generated files, and pushes a fast-forward commit to the site repository. A superseded source revision is skipped.
4. Pages builds the release. The workflow checks the public HTML and JavaScript byte for byte against the uploaded files. A green deployment means both matched. The HTML contains a `songling-revision` meta tag with the full source commit ID.

## Access and rotation

The source repository's `pages-production` environment accepts only the `main` branch. The environment secret `SONGLING_PAGES_KEY` holds the private half of a dedicated SSH deploy key. Its public half has write access to `seamys/songling-play` only. The workflow token has read-only repository permissions. Keep deployment secrets out of test jobs, source control, artifacts and logs.

To rotate the key, create a new Ed25519 key pair for this deployment, install its public key on the site repository with write access, replace the environment secret, verify one release, then revoke the old key. If GitHub changes its SSH host key, verify the [published fingerprints](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints) before updating the pinned host key.

## Recovery

- If checks fail, the site stays on its previous version. Fix the failed check and push to `main`.
- If the site push fails, check the environment policy, the key, the target branch and any extra files in the site repository. The workflow does not force-push.
- If the last step times out, inspect the [Pages build](https://github.com/seamys/songling-play/actions). The site commit may already have landed. Check the live revision before retrying.
- To retry the latest release, re-run its original push workflow. Re-run all jobs if the artifact has expired. To roll back the game, revert the unwanted change in the source repository and merge the revert into `main`. Re-running an old build cannot roll the site back.
