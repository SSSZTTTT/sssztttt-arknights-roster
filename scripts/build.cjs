const fs = require('node:fs'),
  path = require('node:path');
const root = path.resolve(__dirname, '..');
function read(p) {
  return fs.readFileSync(path.join(root, p), 'utf8');
}
function write(p, s) {
  fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
  fs.writeFileSync(path.join(root, p), s);
}
const esbuild = require('esbuild');
const { createHash } = require('node:crypto');
const assets = new Map();
function asset(name, source) {
  const { code } = esbuild.transformSync(source, {
    loader: name.endsWith('.css') ? 'css' : 'js',
    target: 'es2020',
    charset: 'utf8',
    minify: true,
    legalComments: 'none',
    sourcefile: name,
  });
  write('assets/' + name, code);
  assets.set(name, createHash('sha256').update(code).digest('hex').slice(0, 12));
}
// 機能ごとのソースを共通のスコープでまとめ、公開用には入力機能を含めない。
function application(editor) {
  const files = [
    'app',
    'navigation',
    'dialog',
    'roster',
    'statistics',
    'loading',
    ...(editor ? ['training', 'importer'] : ['support']),
  ];
  const preview = editor
    ? ''
    : `
    if(ArkTransport.demo&&ArkTransport.admin){
      const link=document.createElement('link'),script=document.createElement('script');
      link.rel='stylesheet';link.href=document.currentScript.dataset.editorCss;
      script.src=document.currentScript.dataset.editorSrc;
      document.head.append(link,script);
      return;
    }`;
  return `(function(){
    'use strict';
    ${preview}
    const admin=${editor};
    ${files.map((name) => read('src/' + name + '.js')).join('\n')}
    return start();
  })();`;
}
for (const file of ['config.js', 'editor-config.js']) {
  const source = read('src/' + file);
  write('assets/' + file, source);
  assets.set(file, createHash('sha256').update(source).digest('hex').slice(0, 12));
}
for (const name of ['friend-profile', 'model', 'transport', 'fonts', 'editor-rpc', 'editor']) {
  asset(name + '.js', read('src/' + name + '.js'));
}
asset('app.js', application(false));
asset('training-app.js', application(true));
const styles = ['base', 'layout', 'roster', 'statistics', 'dialog', 'navigation', 'loading'];
asset('style.css', styles.map((name) => read('src/styles/' + name + '.css')).join('\n'));
asset('editor.css', read('src/styles/editor.css'));
function page(source, target) {
  const html = read(source).replace('<!-- initial-loading -->', read('src/loading.html').trim());
  write(
    target,
    html.replace(/assets\/([a-z-]+\.(?:css|js))/g, (_, name) => {
      if (!assets.has(name)) throw Error('Missing asset: ' + name);
      return 'assets/' + name + '?v=' + assets.get(name);
    }),
  );
}
page('src/index.html', 'index.html');
page('src/editor.html', 'edit/index.html');
for (const project of ['public', 'editor']) {
  write('gas/' + project + '/Core.gs', read('backend/Core.gs'));
  write('gas/' + project + '/Model.gs', read('src/model.js'));
  if (project === 'editor')
    for (const file of ['Training.gs', 'OperatorImport.gs', 'ImportApi.gs'])
      write('gas/editor/' + file, read('backend/' + file));
  write(
    'gas/' + project + '/Code.gs',
    read('backend/' + { public: 'PublicApi', editor: 'EditorApi' }[project] + '.gs'),
  );
  const manifest = {
    timeZone: 'Asia/Tokyo',
    runtimeVersion: 'V8',
    exceptionLogging: 'STACKDRIVER',
    oauthScopes: [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/script.external_request',
    ],
  };
  manifest.dependencies = {
    enabledAdvancedServices: [{ userSymbol: 'Sheets', serviceId: 'sheets', version: 'v4' }],
  };
  if (project === 'editor') manifest.webapp = { access: 'ANYONE_ANONYMOUS', executeAs: 'USER_DEPLOYING' };
  write('gas/' + project + '/appsscript.json', JSON.stringify(manifest, null, 2));
}
const copyDir = '../GASコピー用/';
function gasCopy(project, label, files) {
  const source = files.map((file) => read('gas/' + project + '/' + file + '.gs').trim()).join('\n\n');
  const code = '// アークナイツ育成記録｜' + label + '｜既存の結合ファイルへ全文上書き\n' + source + '\n';
  write(copyDir + label + '_Code.gs.txt', code);
  return '## ' + label + ' Code.gs（全文）\n\n```javascript\n' + code + '```\n';
}
const publicCode = gasCopy('public', '公開用', ['Model', 'Core', 'Code']);
const editorCode = gasCopy('editor', 'GitHub入力用', [
  'Model',
  'Core',
  'Training',
  'OperatorImport',
  'ImportApi',
  'Code',
]);
const manifest = read('gas/editor/appsscript.json');
write(copyDir + 'GitHub入力用_appsscript.json.txt', manifest);
write(
  copyDir + '公開用・入力用_GASコードブロック.md',
  [
    '# 公開用・GitHub入力用 GAS 貼り付けコード\n',
    '公開用はシートに紐づくGAS、GitHub入力用は独立GASです。それぞれ既存の結合ファイルに上書きし、既存デプロイを新バージョンに更新してください。\n',
    publicCode,
    editorCode,
    '## GitHub入力用 appsscript.json（新規設定用）\n',
    '```json\n' + manifest + '\n```\n',
  ].join('\n'),
);
console.log('Built Pages assets, GAS projects and copy-ready files.');
