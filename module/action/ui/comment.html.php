<?php
declare(strict_types=1);
/**
 * The comment view file of action module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Hao Sun <sunhao@easycorp.ltd>
 * @package     action
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;

$actions = array();
$actions[] = 'submit';
$actions[] = array('data-dismiss' => 'modal', 'text' => $lang->close);

set::title($title);

form
(
    set::url('action', 'comment', "objectType=$objectType&objectID=$objectID"),
    setClass('comment-form'),
    editor
    (
        set::name('actioncomment')
    ),
    !in_array($objectType, array('story', 'doctemplate')) ? fileSelector() : null,
    set::actions($actions)
);
