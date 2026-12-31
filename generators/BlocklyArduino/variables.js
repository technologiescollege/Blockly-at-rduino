/**
 * Visual Blocks Language
 *
 * Copyright 2012 Google Inc.
 * http://blockly.googlecode.com/
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * @fileoverview Variable blocks for Arduino.
 * @author gasolin@gmail.com (Fred Lin)
 */
'use strict';

goog.provide('Blockly.Arduino.variables');

goog.require('Blockly.Arduino');


Blockly.Arduino['variables_get'] = function(block) {
  var code = Blockly.Arduino.variableDB_.getName(block.getFieldValue('VAR'),Blockly.Variables.NAME_TYPE);
  return [code, Blockly.Arduino.ORDER_ATOMIC];
};

Blockly.Arduino['variables_set_type'] = function(block) {
  var argument0 = Blockly.Arduino.valueToCode(block, 'VARIABLE_SETTYPE_INPUT', Blockly.Arduino.ORDER_ASSIGNMENT) || '0';
  var varType = Blockly.Arduino.getArduinoType_(Blockly.Types[block.getFieldValue('VARIABLE_SETTYPE_TYPE')]);
  var code = '(' + varType + ')(' + argument0 + ')';
  return [code, Blockly.Arduino.ORDER_ATOMIC];
};

Blockly.Arduino.isArrayLiteral_ = function(block) {
  if (block.type !== 'array_create_with') {
    return block.type === 'math_number' || block.type === 'logic_boolean' || block.type === 'text';
  }
  for (var i = 0; i < block.itemCount_; i++) {
    var element = block.getInputTargetBlock('ADD' + i);
    if (!element || !Blockly.Arduino.isArrayLiteral_(element)) {
      return false;
    }
  }
  return block.itemCount_ > 0;
};

Blockly.Arduino['variables_set'] = function(block) {
  var argument0 = Blockly.Arduino.valueToCode(block, 'VALUE', Blockly.Arduino.ORDER_ASSIGNMENT) || '0';
  var key = block.getFieldValue('VAR');
  var varName = Blockly.Arduino.variableDB_.getName(key, Blockly.Variables.NAME_TYPE);
  // A prior conditional or dynamic write must stay before any later assignment.
  var firstWrite = !Blockly.Arduino.assignedVariables_[varName];
  Blockly.Arduino.assignedVariables_[varName] = true;
  var value = block.getInputTargetBlock('VALUE');
  if (firstWrite && value && value.type === 'array_create_with' && !block.getParent()) {
    var declaration = Blockly.Arduino.variables_[key];
    if (declaration && declaration.slice(-2) === '];' &&
        Blockly.Arduino.isArrayLiteral_(value)) {
      Blockly.Arduino.addVariable(key, declaration.slice(0, -1) + ' = ' + argument0 + ';', true);
      return '';
    }
  }
  var code = varName + ' = ' + argument0 + ';\n';
  return code;
};

Blockly.Arduino['variables_const'] = function(block) {
  var argument0 = Blockly.Arduino.valueToCode(block, 'VALUE', Blockly.Arduino.ORDER_ASSIGNMENT) || '0';
  var varName = Blockly.Arduino.variableDB_.getName(block.getFieldValue('VAR'), Blockly.Variables.NAME_TYPE);
  var typeBlock = Blockly.Arduino.getArduinoType_(Blockly.Types.getChildBlockType(block));
  Blockly.Arduino.variables_[varName] = 'const ' + typeBlock + ' ' + varName + ' = ' + argument0 + ';';
  return '';
};

Blockly.Arduino['variables_set_init'] = function(block){
  var argument0 = Blockly.Arduino.valueToCode(block, 'VALUE', Blockly.Arduino.ORDER_ASSIGNMENT) || '0';
  var varName = Blockly.Arduino.variableDB_.getName(block.getFieldValue('VAR'), Blockly.Variables.NAME_TYPE);
  var varType = Blockly.Arduino.getArduinoType_(Blockly.Types[block.getFieldValue('VARIABLE_SETTYPE_TYPE')]);
  Blockly.Arduino.variables_[varName] = varType + ' ' + varName + ' = ' + argument0 + ';';
  return '';
};
