<?php
declare(strict_types=1);
/**
 * The domainview view file of system module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Zeng Gang<zenggang@easycorp.ltd>
 * @package     system
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;
include 'sidebar.html.php';

$expiredDate = !empty($cert) ? zget($cert, 'expiredDate', '') : '';

panel
(
    set::size('lg'),
    set::title($lang->system->domain->common),
    to::headingActions
    (
        btn
        (
            setClass('primary'),
            setData('toggle', 'modal'),
            $lang->system->domain->editDomain,
            set::url($this->createLink('system', 'editDomain'))
        )
    ),
    tableData
    (
        item
        (
            set::name($lang->system->domain->currentDomain),
            zget($domainSettings, 'customDomain', '')
        ),
        item
        (
            set::name($lang->system->domain->expiredDate),
            $expiredDate
        )
    )
);
