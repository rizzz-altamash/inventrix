import { createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Button from '../../components/ui/Button';
import Input, { Select, Switch, Textarea } from '../../components/ui/Input';
import { Pagination, Tabs } from '../../components/ui/Data';
import { LoadingState } from '../../components/ui/Feedback';
import LoadError from '../../components/LoadError';

const root = createRoot(document.querySelector('#root'));
const output = document.querySelector('output');
const find = selector => document.querySelector(selector);
function check(ok, message) {
  if (!ok) throw Error(message);
}

try {
  const ref = createRef();
  let calls = 0;
  const retry = () => calls++;
  const render = loading => flushSync(() => root.render(<>
    <Input ref={ref} label="Code" hint="Use the item code" error="Invalid code" aria-describedby="extra" />
    <span id="extra">Additional help</span>
    <Select label="Category"><option>Stationery</option></Select>
    <Textarea label="Note" />
    <Switch label="Receive alerts" defaultChecked />
    <Button loading={loading} onClick={retry}>Save</Button>
  </>));
  render(true);
  const input = ref.current;
  check(input.labels[0].textContent === 'Code' && input.getAttribute('aria-invalid') === 'true', 'input label');
  const ids = input.getAttribute('aria-describedby').split(' ');
  check(ids.length === 3 && ids.every(id => document.getElementById(id)), 'description references');
  check(find('select').labels[0].textContent === 'Category' && find('textarea').labels[0].textContent === 'Note', 'labels');
  check(find('button').disabled && find('button').getAttribute('aria-busy') === 'true', 'busy semantics');
  find('button').click();
  input.value = 'Draft';
  find('[role=switch]').click();
  render(false);
  check(calls === 0 && ref.current === input && input.value === 'Draft' && !find('[role=switch]').checked, 'state');
  find('button').click();
  check(calls === 1, 're-enabled control');

  let page = 1;
  flushSync(() => root.render(<Pagination page={page} pages={2000} onChange={n => { page = n; }} />));
  check(find('[aria-label="Previous page"]').disabled && document.querySelectorAll('button').length <= 8, 'pagination bounds');
  find('[aria-label="Next page"]').click();
  check(page === 2, 'next page');
  find('input').value = '1999';
  find('form').requestSubmit();
  check(page === 1999, 'page jump');

  let tab = 'a';
  flushSync(() => root.render(<Tabs id="test" label="Details" value={tab} onChange={id => { tab = id; }}
    items={[{ id: 'a', name: 'First' }, { id: 'b', name: 'Second' }]} />));
  find('[role=tab]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  check(tab === 'b' && document.activeElement.textContent === 'Second', 'keyboard tab wrap');

  flushSync(() => root.render(<LoadingState label="Loading items" />));
  check(find('[role=status]').textContent === 'Loading items', 'loading announcement');
  flushSync(() => root.render(<LoadError label="items" retry={retry} />));
  check(find('[role=alert]').textContent.includes('items'), 'error announcement');
  find('button').click();
  check(calls === 2, 'retry');
  output.textContent = 'passed';
} catch (error) {
  output.textContent = error.message;
}
