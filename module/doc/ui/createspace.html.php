<?php
declare(strict_types=1);
/**
 * The createSpace view file of doc module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Yidong Wang<yidong@chandao.com>
 * @package     doc
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;

formPanel
(
    set::title($lang->doc->createSpace),
    set::actions(false),
    formGroup
    (
        set::label($lang->doclib->spaceName),
        set::width('5/6'),
        inputGroup
        (
            input(set::name('name')),
            btn(setClass('primary'), set::btnType('submit'), $lang->save),
        )
    )
);
