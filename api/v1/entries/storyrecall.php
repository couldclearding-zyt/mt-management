<?php
/**
 * The story recall entry point of ZenTaoPMS.
 *
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.cnezsoft.com)
 * @license     ZPL(http://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Chunsheng Wang <chunsheng@cnezsoft.com>
 * @package     entries
 * @version     1
 * @link        https://www.mt-power.com.cn/index.html
 */
class storyRecallEntry extends entry
{
    /**
     * Delete method.
     *
     * @param  int    $storyID
     * @access public
     * @return string
     */
    public function delete($storyID)
    {
        $control = $this->loadController('story', 'recall');
        $control->recall($storyID, 'view', 'yes', $this->param('type', 'story'));

        $this->getData();
        return $this->sendSuccess(200, 'success');
    }
}
