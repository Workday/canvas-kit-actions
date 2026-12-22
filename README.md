## Canvas Kit Actions

This repository contains custom Github Actions that aid in the release process of https://github.com/Workday/canvas-kit. This is a monorepo of multiple actions.

### `verify-pull-request`

This action runs the following checks:

- **Ensure the base/target branch is correct.**
  Canvas Kit release patch versions on every commit, but minor and major releases on a cadence. In order to support this workflow, prerelease branches are used. If a pull request contains a feature, it must target a prerelease branch. Breaking changes also should only go into prerelease branches
- **Ensure a Summary section is present**
  A Summary is used for the extended commit message and should contain `Fixes` or `Resovles` pointing to an issue number and a short description of the motivation of a pull request.

Failure of these checks will display an error message describing what check failed. This action can only be run in the context of a `pull_request` or `pull_request_target` event as a PR number is needed.

#### Example

```yml
- uses: Workday/canvas-kit-actions/generate-changeset@v2
  with:
    token: ${{ secrets.GITHUB_TOKEN }} # needs read access
```

### `generate-changeset`

Given a `fromRef`, a `toRef`, and a `tagName`, this action will perform a comparison between the `fromRef` and the `toRef` and create a changeset from commits in this range. A `title` and `body` will be returned as outputs for use in updating a CHANGELOG and creating releases. This action does not change or access the workspace though.

#### Example

```yml
- uses: Workday/canvas-kit-actions/generate-changeset@v2
  id: generate-changeset
  with:
    token: ${{ secrets.GITHUB_TOKEN }} # needs read access
    fromRef: v5.1.0 # Could be determined by version field of `package.json` or `lerna.json`
    toRef: master # Branch the workflow file is operating on
    tagName: v5.2.0 # New tag name. Most likely determined using semantic release or conventional commits

- name: Echo output
  run: echo "${{steps.generate-changeset.outputs.title}} ${{steps.generate-changeset.outputs.body}}"
```

### `close-related-issues`

#### Example

```yml
name: Close Linked Issues

on:
  pull_request_target:
    types: [closed]

jobs:
  main:
    runs-on: ubuntu-latest
    steps:
      - uses: Workday/canvas-kit-actions/close-related-issues@v2
        with:
          token: ${{ secrets.GITHUB_TOKEN }}
```

### `report-failure`

Creates a failure message in Slack given a webhook URL and a message.

#### Example

```yml
jobs:
  main:
    runs-on: ubuntu-latest

    steps:
      - uses: Workday/canvas-kit-actions/report-failure@v2
        if: failure()
        with:
          slackWebhook: ${{ secrets.SLACK_WEBHOOK }}
          slackMessage: |
            Release job failed. Please check error logs.
```

### `get-next-branches`

Returns the branches to forward merge the current branch into, based on an order you define. Use `->` between a branch and the next one, and separate rules with new lines or commas. Chains such as `a -> b -> c` are allowed, and cycles are rejected.

| Input    | Required | Default                                                                                 |
| -------- | -------- | --------------------------------------------------------------------------------------- |
| `branch` | No       | The branch that triggered the workflow                                                  |
| `order`  | No       | `support -> master -> prerelease/minor -> prerelease/major`, `main -> prerelease/minor` |

| Output     | Description                                                         |
| ---------- | ------------------------------------------------------------------- |
| `branches` | JSON array of the direct next branches. `[]` at the end of a chain. |
| `has-next` | `true` if `branches` is not empty.                                  |

A branch that is not in the order fails the action.

#### Example

```yml
jobs:
  next:
    runs-on: ubuntu-latest
    outputs:
      branches: ${{ steps.next.outputs.branches }}
      has-next: ${{ steps.next.outputs.has-next }}
    steps:
      - uses: Workday/canvas-kit-actions/get-next-branches@v2
        id: next
        with:
          order: |
            support -> main
            main -> preminor/tokens
            main -> preminor/icons
            preminor/tokens -> premajor/tokens

  merge:
    needs: next
    if: needs.next.outputs.has-next == 'true' # an empty matrix is an error
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false # a conflict in one branch should not cancel the others
      matrix:
        branch: ${{ fromJSON(needs.next.outputs.branches) }}
    steps:
      - run: echo "Merge ${{ github.ref_name }} into ${{ matrix.branch }}"
```

### `release`

Makes release based on given version or patch as default.

#### Example

```yml
jobs:
  main:
    runs-on: ubuntu-latest

    steps:
      - uses: Workday/canvas-kit-actions/release@v2
        with:
          gh_token: ${{ secrets.GITHUB_TOKEN }}
          gh_rw_token: ${{ secrets.GH_RW_TOKEN }}
          publish_token: ${{ secrets.NPM_CI_PUBLISH_TOKEN }}
          chromatic_project_token: ${{ secrets.CHROMATIC_APP_CODE }}
          version: 'minor'
```

### `do-release`

#### Purpose

This GitHub Action automates the release or prerelease process, supporting version bumping, changelog attachment, and publishing. It integrates with **changeset** by default but can be customized for other workflows.

#### Inputs

| Input Name            | Required | Default                 | Description                                                                                                                                                           |
| --------------------- | -------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `buildScript`         | ❌ No     | `yarn build`            | Command to build the package before release. Defaults to `yarn build`.                                                                                                |
| `changelog`           | ❌ No     | `""`                    | Text for the changelog to include in the release.                                                                                                                     |
| `commitScript`        | ❌ No     | N/A                     | Command to commit changes (e.g., version bumps, changelogs). If not provided, the commit message defaults to: `"chore: Release <package> v<version> [skip release]"`. |
| `ghToken`             | ✅ Yes    | N/A                     | GitHub token with read/write permissions for release operations.                                                                                                      |
| `package`             | ✅ Yes    | N/A                     | The package name for correct versioning.                                                                                                                              |
| `packagePath`         | ✅ Yes    | N/A                     | Path to the folder of the package to be released.                                                                                                                     |
| `preid`               | ❌ No     | N/A                     | Preid to specify a prerelease version tag (e.g., `beta`, `rc`).                                                                                                       |
| `prerelease`          | ❌ No     | `false`                 | Flag to indicate whether this is a prerelease. If `true`, both `preid` and `version` must be provided.                                                                |
| `releaseScript`       | ❌ No     | `npx changeset publish` | Command to perform the release action (e.g., deploy or publish). Defaults to `npx changeset publish`.                                                                 |
| `skipCreateChangelog` | ❌ No     | N/A                     | If set to `true`, changelog creation is skipped.                                                                                                                      |
| `skipCreateTag`       | ❌ No     | `true`                  | If set to `true`, git tag creation (`package@version`) is skipped. Defaults to `true`, as Changeset auto-creates tags.                                                |
| `skipGithubRelease`   | ❌ No     | N/A                     | If set to `true`, skips creating a GitHub release.                                                                                                                    |
| `skipPush`            | ❌ No     | N/A                     | If set to `true`, skips pushing the created commit and tag to the origin branch.                                                                                      |
| `skipTagsPush`        | ❌ No     | N/A                     | If set to `true`, skips pushing the created tags to the origin branch.                                                                                                |
| `version`             | ✅ Yes    | N/A                     | The version type for the release: `patch`, `minor`, or `major`.                                                                                                       |
| `versionScript`       | ❌ No     | `npx changeset version` | Command to bump the package version. Defaults to `npx changeset version`.                                                                                             |

#### Outputs

| Output Name       | Description                  |
| ----------------- | ---------------------------- |
| `releasedVersion` | The released version number. |

#### Usage

**Standard Release**

```yaml
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@9c091bb21b7c1c1d1991bb908d89e4e9dddfe3e0 # v7.0.0

      - name: Release package
        uses: Workday/canvas-kit-actions/do-release@v2
        with:
          ghToken: ${{ secrets.GITHUB_TOKEN }}
          version: 'minor'
          package: 'my-package'
          packagePath: 'packages/my-package'
          buildScript: 'yarn build'
          commitScript: 'git commit -am "chore: Release minor version"'
          releaseScript: 'yarn release'
          versionScript: 'npx changeset version'
          skipCreateTag: true
          skipGithubRelease: true
```

**Prerelease (Beta)**

```yaml
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@9c091bb21b7c1c1d1991bb908d89e4e9dddfe3e0 # v7.0.0

      - name: Beta Release
        uses: Workday/canvas-kit-actions/do-release@v2
        with:
          ghToken: ${{ secrets.GITHUB_TOKEN }}
          version: 'minor'
          package: 'my-package'
          packagePath: 'packages/my-package'
          prerelease: true
          preid: 'beta'
          buildScript: 'yarn build'
          commitScript: 'git commit -am "chore: Release beta version"'
          releaseScript: 'yarn release'
          versionScript: 'npx changeset version'
          skipGithubRelease: true
```

#### Notes

- `ghToken` must have **read/write** permissions to perform release operations.
- When `prerelease` is `true`, ensure `preid` and `version` are set (e.g., `beta`, `minor`).
- The action supports overriding default scripts to adapt to various publishing strategies.
- For npm users, replace `yarn` commands with appropriate `npm` equivalents.
- By default, git tags are skipped (`skipCreateTag: true`), since Changeset auto-generates tags. Set to `false` if you prefer manual tag creation.
