import { withPushups } from './home-pushups.js'
import assert from 'node:assert/strict'
import { test } from 'vitest'

test('Push-up targets advance independently and skip legacy and discarded sessions', () => {
  const base = { routines: [{ id:'r', name:'Отжимания дома', ex:[{id:'p'}] }], entries:[{id:'p',rid:'r'}] }
  const active = {entries:[{id:'p',rid:'r',sets:[{done:true,r:20}],target:{reps:20,sets:15}}]}
  const before = JSON.stringify(active)
  const history = [active]
  const start = level => withPushups(base, level, history)
  const targets = () => ['Light','Medium','Hard'].map(level => start(level).entries[0].target.reps)
  assert.deepEqual(targets(),[24,22,20])
  history.push(start('Hard'))
  assert.deepEqual(targets(),[24,22,20])
  for (const [level,n,reps] of [['Light',5,24],['Hard',15,20],['Medium',10,22],['Light',5,25]]) {
    const w = start(level)
    const e = w.entries[0]
    assert.equal(e.sets.length,n)
    assert.ok(e.sets.every(row => !row.done && row.r === reps))
    assert.equal(e.target.restSec,120)
    e.sets[0].done = true
    history.unshift(w)
  }
  assert.deepEqual(targets(),[26,23,21])
  assert.equal(JSON.stringify(active),before)
})
