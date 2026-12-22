import {actionsCore as core, actionsGithub as github} from '../lib'
import {getNextBranches} from '../utils'

async function run() {
  const branch = core.getInput('branch') || github.context.ref.replace('refs/heads/', '')
  const order = core.getInput('order', {required: true})
  const branches = getNextBranches(branch, order)

  core.setOutput('branches', JSON.stringify(branches))
  core.setOutput('has-next', String(branches.length > 0))
}

run().catch(e => {
  if (e instanceof Error) {
    core.setFailed(e.message)
  }
})
