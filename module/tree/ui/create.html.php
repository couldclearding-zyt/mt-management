<?php
declare(strict_types=1);
/**
 * The create view file of tree module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Yuting Wang<wangyuting@easycorp.ltd>
 * @package     tree
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;
formPanel
(
    setID('createForm'),
    set::title($title),
    set::labelWidth('120px'),
    formGroup
    (
        set::required(true),
        set::label($lang->tree->name),
        set::name('name'),
        set::control('input')
    ),
    formGroup
    (
        set::label($lang->tree->short),
        set::name('short'),
        set::control('input')
    )
);
