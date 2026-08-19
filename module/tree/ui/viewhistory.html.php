<?php
declare(strict_types=1);
/**
 * The view history view file of tree module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Sun Guangming<sunguangming@easycorp.ltd>
 * @package     tree
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;
history(set::commentBtn(false), set::objectType('module'), set::objectID($productID));
h::css('.history-panel {box-shadow: none}');
