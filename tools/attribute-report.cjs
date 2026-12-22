#!/usr/bin/env node
// Compatibility command name; measurement now uses the current V2 career.
const { runCli } = require('./current-career-report.cjs');
runCli('attributes');
