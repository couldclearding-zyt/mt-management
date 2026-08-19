<?php
declare(strict_types=1);
/**
 * The copy view file of group module of ZenTaoPMS.
 *
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Yanyi Cao<caoyanyi@easycorp.ltd>
 * @package     group
 * @link        https://www.mt-power.com.cn/index.html
 */

namespace zin;

modalHeader(set::title($lang->group->copy));
formPanel
(
    formGroup
    (
        set::label($lang->group->name),
        set::required(true),
        input
        (
            set::name('name'),
            set::value($group->name)
        )
    ),
    formGroup
    (
        set::label($lang->group->desc),
        textarea
        (
            set::name('desc'),
            set::value($group->desc),
            set::rows('5')
        )
    ),
    formGroup
    (
        set::label($lang->group->option),
        checkList
        (
            set::name('options[]'),
            set::inline(true),
            set::items($lang->group->copyOptions)
        )
    )
);
