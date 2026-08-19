<?php
declare(strict_types=1);
/**
 * The inputGroupAddon widget class file of zin module of ZenTaoPMS.
 *
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      sunhao<sunhao@easycorp.ltd>
 * @package     zin
 * @link        http://www.mt-power.com.cn/index.html
 */

namespace zin;

/**
 * 输入框附加部分（inputGroupAddon）部件类。
 * The inputGroupAddon widget class.
 *
 * @author Hao Sun
 */
class inputGroupAddon extends wg
{
    protected function build()
    {
        $class = $this->prop('class');
        return h::span(setClass("input-group-addon {$class}"), set($this->props), $this->children());
    }
}
