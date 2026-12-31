'use strict';

// Run with node tests/array-initialization.js. Supply only the Blockly host
// interfaces needed by the project's typing and Arduino generators.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Blockly = {
  Blocks: new Proxy({}, {get: (blocks, key) => blocks[key] || (blocks[key] = {})}),
  Types: {}, Variables: {}, Msg: {},
  Generator: function() { this.addReservedWords = () => {}; },
  Names: function() {
    this.reset = () => {};
    this.getName = name => name.replace(/ /g, '_');
  }
};
const context = vm.createContext({
  Blockly, window: {parseFloat},
  goog: {provide() {}, require() {}, isArray: Array.isArray}
});
for (const file of [
  'core/Ardublockly/type.js', 'core/Ardublockly/types.js',
  'core/Ardublockly/static_typing.js', 'blocks/BlocklyArduino/variables.js',
  'blocks/BlocklyArduino/blocks_typing.js', 'generators/generator_arduino.js',
  'generators/Blockly/math.js', 'generators/BlocklyArduino/array.js',
  'generators/BlocklyArduino/variables.js'
]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'),
      context, {filename: file});
}

const arduino = Blockly.Arduino;
arduino.valueToCode = (block, key) => {
  const child = block.getInputTargetBlock(key);
  return String(arduino[child.type].call(child, child)[0]);
};

function input(child) {
  return {connection: {targetBlock: () => child}};
}

function literal(value) {
  if (!Array.isArray(value)) {
    return Object.assign(Object.create(Blockly.Blocks.math_number), {
      type: 'math_number', getFieldValue: () => String(value)
    });
  }
  const children = value.map(literal);
  return Object.assign(Object.create(Blockly.Blocks.array_create_with), {
    type: 'array_create_with', itemCount_: children.length,
    inputList: [{}].concat(children.map(input)),
    getInputTargetBlock: key => children[Number(key.slice(3))]
  });
}

function assignment(name, value, parent = null) {
  const child = literal(value);
  return Object.assign(Object.create(Blockly.Blocks.variables_set), {
    type: 'variables_set', inputList: [input(child)],
    getFieldValue: () => name, getVars: () => [name], getConnections_: () => [],
    getParent: () => parent, getInputTargetBlock: () => child
  });
}

function sketch(name, value, parent = null) {
  const block = assignment(name, value, parent);
  arduino.init({getTopBlocks: () => [block]});
  return arduino.finish(arduino.variables_set(block));
}

const example = sketch('adf', [0, 1, 2]);
assert.strictEqual(example.trim().replace(/\s+/g, ' '),
    'int adf[3] = {0, 1, 2}; void setup() { } void loop() { }');
assert.ok(sketch('my grid', [[1, 2, 3], [4, 5, 6]]).startsWith(
    'int my_grid[2][3] = {{1, 2, 3}, {4, 5, 6}};'));
assert.ok(sketch('n', [-1]).startsWith('int n[1] = {-1};'));
assert.ok(sketch('n', 7).includes('void loop() {\n  n = 7;'));
assert.ok(sketch('a', [1], {}).startsWith('int a[1];'));
assert.ok(sketch('wide', [50000, 40000]).startsWith('long wide[2] = {50000, 40000};'));
assert.ok(sketch('decimal', [1.5, 2.5]).startsWith('float decimal[2] = {1.5, 2.5};'));

// A later write must not silently replace the first initializer.
const first = assignment('a', [1]);
arduino.init({getTopBlocks: () => [first]});
assert.strictEqual(arduino.variables_set(first), '');
assert.strictEqual(arduino.variables_set(assignment('a', [2])), 'a = {2};\n');
assert.strictEqual(arduino.variables_.a, 'int a[1] = {1};');
assert.strictEqual(arduino.isArrayLiteral_({type: 'variables_get'}), false);
assert.strictEqual(arduino.isArrayLiteral_(literal([])), false);

// A conditional write leaves a bare declaration, but a second top-level
// assignment still belongs in loop(). A new sketch resets the write history.
const conditional = assignment('a', [1], {});
arduino.init({getTopBlocks: () => [conditional]});
assert.strictEqual(arduino.variables_set(conditional), 'a = {1};\n');
assert.strictEqual(arduino.variables_set(assignment('a', [2])), 'a = {2};\n');
assert.strictEqual(arduino.variables_.a, 'int a[1];');
assert.ok(sketch('a', [3]).startsWith('int a[1] = {3};'));
