<?php
/**
 * 按系统统计应用总数。
 * Count of application.
 *
 * 范围：system
 * 对象：application
 * 目的：scale
 * 度量名称：按系统统计应用总数
 * 单位：无
 * 描述：按系统统计的应用总数是指在明泰DevOps平台中使用的全部应用总数。
 * 定义：所有安装的应用个数求和;
 *
 * @copyright Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @author    Yanyi Cao <caoyanyi@easycorp.ltd>
 * @package
 * @uses      func
 * @license   ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @Link      https://www.mt-power.com.cn/index.html
 */
class count_of_application extends baseCalc
{
    public $dataset = 'getApplications';

    public $fieldList = array('count', 'instanceCount');

    public $result = 0;

    public function calculate($row)
    {
        $this->result = $row->count + $row->instanceCount;
    }

    public function getResult($options = array())
    {
        $records = $this->getRecords(array('value'));
        return $this->filterByOptions($records, $options);
    }
}
