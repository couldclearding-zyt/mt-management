<?php
declare(strict_types=1);
/**
 * The whitelist widget class file of zin module of ZenTaoPMS.
 *
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Gang Liu <liugang@easycorp.ltd>
 * @package     zin
 * @link        http://www.mt-power.com.cn/index.html
 */
namespace zin;

requireWg('userpicker');

class whitelist extends userPicker
{
    protected static array $defaultProps = array(
        'name' => 'whitelist[]'
    );
}
