#!/usr/bin/env php
<?php

/**

title=测试 convertModel::getJiraSprint();
timeout=0
cid=15780

- 步骤1：正常项目列表，无API配置返回空数组显示为0 @0
- 步骤2：空项目列表，返回空数组显示为0 @0
- 步骤3：单个项目ID，无API配置返回空数组显示为0 @0
- 步骤4：多个项目ID，无API配置返回空数组显示为0 @0
- 步骤5：不存在项目ID，无API配置返回空数组显示为0 @0

*/

// 1. 导入依赖（路径固定，不可修改）
include dirname(__FILE__, 5) . '/test/lib/init.php';
include dirname(__FILE__, 2) . '/lib/model.class.php';

// 2. 用户登录（选择合适角色）
su('admin');

// 3. 设置测试环境（模拟session数据）
global $app;
$app->session->set('jiraMethod', 'file'); // 使用file方法避免数据库连接问题

// 4. 创建测试实例（变量名与模块名一致）
$convertTest = new convertModelTest();

// 5. 🔴 强制要求：必须包含至少5个测试步骤
r($convertTest->getJiraSprintTest(array('10001', '10002'))) && p() && e('0'); // 步骤1：正常项目列表，无API配置返回空数组显示为0
r($convertTest->getJiraSprintTest(array())) && p() && e('0'); // 步骤2：空项目列表，返回空数组显示为0
r($convertTest->getJiraSprintTest(array('10001'))) && p() && e('0'); // 步骤3：单个项目ID，无API配置返回空数组显示为0
r($convertTest->getJiraSprintTest(array('10001', '10002', '10003'))) && p() && e('0'); // 步骤4：多个项目ID，无API配置返回空数组显示为0
r($convertTest->getJiraSprintTest(array('99999'))) && p() && e('0'); // 步骤5：不存在项目ID，无API配置返回空数组显示为0