<?php
declare(strict_types=1);
/**
 * The addtemplatetype view file of doc module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Zhou Xin<zhouxin@chandao.net>
 * @package     doc
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;

formPanel
(
    detailHeader
    (
        to::title
        (
            entityLabel
            (
                setClass('text-xl font-black'),
                set::level(1),
                set::text($lang->docTemplate->addTemplateType)
            )
        )
    ),
    setID('addForm'),
    set::submitBtnText($lang->save),
    formGroup
    (
        set::label($lang->docTemplate->scope),
        picker
        (
            set::name('root'),
            set::value($scope),
            set::items($scopes),
            set::required(true),
            on::change('changeScope')
        )
    ),
    formGroup
    (
        set::label($lang->docTemplate->parentModule),
        picker
        (
            set::name('parent'),
            set::value($parentModule),
            set::items($moduleItems),
            set::required(true)
        )
    ),
    formGroup
    (
        set::required(true),
        set::name('name'),
        set::label($lang->docTemplate->typeName),
        set::control('input')
    )
);
