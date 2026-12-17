import test from '../boxtape.js'

test('basic assertions', (t) => {
  t.plan(4);

  t.equal(1 + 1, 2, 'addition works');
  t.ok(true, 'truthy values work');
  t.notOk(false, 'falsy values work');
  t.deepEqual(
    { name: 'Boxtape' },
    { name: 'Boxtape' },
    'objects are compared correctly'
  );
});

test('fail', (t) => {
  t.equal(1, 2)
})