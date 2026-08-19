<?php
declare(strict_types=1);
/**
 * The browse view file of company module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Mengyi Liu <liumengyi@easycorp.ltd>
 * @package     company
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;

featureBar
(
    set::load(''),
    set::current($scope),
    set::linkParams("scope={key}")
);

div
(
    setStyle('flex', '1 1 auto'),
    dtable
    (
        set::cols(array()),
        set::data(array()),
        set::emptyTip($lang->metric->emptyCollect)
    )
);

render();
