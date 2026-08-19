#!/usr/bin/env php
<?php

/**

title=测试 storyZen::convertChildID();
timeout=0
cid=0

- 步骤1：正常ID列表
 -  @1
 - 属性1 @2
 - 属性2 @3
- 步骤2：包含带减号的子需求ID
 -  @1
 - 属性1 @2
 - 属性2 @3
- 步骤3：包含重复的ID
 -  @1
 - 属性1 @2
 - 属性3 @3
- 步骤4：包含空值的数组
 -  @1
 - 属性3 @2
 - 属性5 @3
- 步骤5：混合情况
 -  @1
 - 属性1 @5
 - 属性2 @2
 - 属性3 @10

*/

// 1. 导入依赖（路径固定，不可修改）
include dirname(__FILE__, 5) . '/test/lib/init.php';
include dirname(__FILE__, 2) . '/lib/storyzen.unittest.class.php';

// 2. 用户登录（选择合适角色）
su('admin');

// 3. 创建测试实例（变量名与模块名一致）
$storyTest = new storyZenTest();

// 4. 🔴 强制要求：必须包含至少5个测试步骤
r($storyTest->convertChildIDTest([1, 2, 3])) && p('0,1,2') && e('1,2,3'); // 步骤1：正常ID列表
r($storyTest->convertChildIDTest(['100-1', '100-2', '100-3'])) && p('0,1,2') && e('1,2,3'); // 步骤2：包含带减号的子需求ID
r($storyTest->convertChildIDTest([1, 2, 2, 3, 3, 3])) && p('0,1,3') && e('1,2,3'); // 步骤3：包含重复的ID
r($storyTest->convertChildIDTest([1, '', 0, 2, null, 3])) && p('0,3,5') && e('1,2,3'); // 步骤4：包含空值的数组
r($storyTest->convertChildIDTest([1, '100-5', 2, '200-10', 0, ''])) && p('0,1,2,3') && e('1,5,2,10'); // 步骤5：混合情况