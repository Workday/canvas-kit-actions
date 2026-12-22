"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const lib_1 = require("../lib");
const utils_1 = require("../utils");
async function run() {
    const branch = lib_1.actionsCore.getInput('branch') || lib_1.actionsGithub.context.ref.replace('refs/heads/', '');
    const order = lib_1.actionsCore.getInput('order', { required: true });
    const branches = (0, utils_1.getNextBranches)(branch, order);
    lib_1.actionsCore.setOutput('branches', JSON.stringify(branches));
    lib_1.actionsCore.setOutput('has-next', String(branches.length > 0));
}
run().catch(e => {
    if (e instanceof Error) {
        lib_1.actionsCore.setFailed(e.message);
    }
});
