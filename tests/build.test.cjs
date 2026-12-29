const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

test('each page uses its own application and contains only the intended actions', () => {
  const app = read('assets/app.js'),
    editor = read('assets/training-app.js');
  assert.match(app, /send-request/);
  assert.doesNotMatch(app, /save-training|import-confirm|history-list/);
  assert.match(editor, /save-training/);
  assert.match(editor, /import-confirm/);
  assert.match(editor, /history-list/);
  assert.doesNotMatch(editor, /send-request/);
  assert.match(read('edit/index.html'), /data-application-src="..\/assets\/training-app.js\?v=/);
});

test('GAS projects contain current model, core and their own entry points', () => {
  for (const project of ['public', 'editor']) {
    const files = {
      Model: 'src/model.js',
      Core: 'backend/Core.gs',
    };
    if (project === 'editor')
      for (const name of ['Training', 'OperatorImport', 'ImportApi']) files[name] = 'backend/' + name + '.gs';
    files.Code = project === 'public' ? 'backend/PublicApi.gs' : 'backend/EditorApi.gs';
    const parts = Object.entries(files).map(([name, path]) => {
      const generated = read('gas/' + project + '/' + name + '.gs');
      assert.equal(generated, read(path));
      return generated.trim();
    });
    const source = parts.join('\n\n');
    new vm.Script(source);
    const destination =
      '../GASコピー用/' + (project === 'public' ? '公開用' : 'GitHub入力用') + '_Code.gs.txt';
    if (fs.existsSync(destination))
      assert.equal(read(destination).split('\n').slice(1).join('\n').trim(), source);
  }
});
