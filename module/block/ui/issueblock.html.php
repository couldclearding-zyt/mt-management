<?php
declare(strict_types=1);
/**
* The issue block view file of block module of ZenTaoPMS.
* @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
* @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
* @author      Yuting Wang <wangyuting@easycorp.ltd>
* @package     block
* @link        https://www.mt-power.com.cn/index.html
*/

namespace zin;

$cols = $longBlock ? $config->block->issue->dtable->fieldList : $config->block->issue->dtable->short->fieldList;

blockPanel
(
    setClass('issue-block list-block'),
    dtable
    (
        setID('issue'),
        set::bordered(false),
        set::horzScrollbarPos('inside'),
        set::cols(array_values($cols)),
        set::data(array_values($issues))
    )
);

render();
