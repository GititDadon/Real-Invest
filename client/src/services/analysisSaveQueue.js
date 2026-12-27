// Saves of the analysis history run one after another, so a property is
// never created twice. One queue for the whole app: a save started on leaving
// the analysis page is still running when the next page asks for the history.
let queue = Promise.resolve()

/**
 * Runs task() after the saves already queued. Resolves (or rejects) as the
 * task does; a failed save does not stop the ones after it.
 */
export function queueAnalysisSave(task) {
  const run = queue.then(() => task())
  queue = run.catch(() => {})
  return run
}

// Resolves when every save queued so far has ended (failed ones too)
export function analysisSavesDone() {
  return queue
}
