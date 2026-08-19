<?php
declare(strict_types=1);
/**
 * The task block view file of block module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Tingting Dai <daitingting@easycorp.ltd>
 * @package     block
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;

if(!$longBlock)
{
    unset($config->block->task->dtable->fieldList['deadline']);
    unset($config->block->task->dtable->fieldList['estimate']);
    unset($config->block->task->dtable->fieldList['left']);
    unset($config->block->task->dtable->fieldList['progress']);
}

blockPanel
(
    setClass('list-block'),
    dtable
    (
        set::height(318),
        set::bordered(false),
        set::horzScrollbarPos('inside'),
        set::cols(array_values($config->block->task->dtable->fieldList)),
        set::data(array_values($tasks))
    )
);

render();
