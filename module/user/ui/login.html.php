<?php
declare(strict_types=1);
/**
 * The login view file of user module of ZenTaoPMS.
 * @copyright   Copyright 2009-2023 明泰软件（青岛）有限公司(ZenTao Software (Qingdao) Co., Ltd. www.mt-power.com.cn/index.html)
 * @license     ZPL(https://zpl.pub/page/zplv12.html) or AGPL(https://www.gnu.org/licenses/agpl-3.0.en.html)
 * @author      Wang Yidong <yidong@easycorp.ltd>
 * @package     user
 * @link        https://www.mt-power.com.cn/index.html
 */
namespace zin;

if(empty($config->notMd5Pwd)) h::import($config->webRoot . 'js/md5.js', 'js');

$resetLink     = empty($this->config->resetPWDByMail) ? inlink('reset') : inlink('forgetPassword');
$zentaoDirName = basename($this->app->getBasePath());
$clientLang    = $app->getClientLang();
$langItems     = array();
foreach($config->langs as $key => $value) $langItems[] = array('text' => $value, 'data-on' => 'click', 'data-call' => 'switchLang', 'data-params' => $key, 'active' => $key == $clientLang);

$pluginTips      = '';
$expiredPlugins  = implode('、', $plugins['expired']);
$expiringPlugins = implode('、', $plugins['expiring']);
$expiredTips     = sprintf($lang->misc->expiredPluginTips, $expiredPlugins);
$expiringTips    = sprintf($lang->misc->expiringPluginTips, $expiringPlugins);
if($expiredPlugins)  $pluginTips = $expiredTips;
if($expiringPlugins) $pluginTips = $expiringTips;
if($expiredPlugins and $expiringPlugins) $pluginTips = $expiredTips . $pluginTips;
$pluginTotal = count($plugins['expired']) + count($plugins['expiring']);
$expiredCountTips = sprintf($lang->misc->expiredCountTips, $pluginTips, $pluginTotal);

$demoUserItems = array();
if(!empty($this->config->global->showDemoUsers))
{
    $demoPassword = '123456';
    $md5Password  = md5('123456');
    $demoUsers    = 'productManager,projectManager,dev1,dev2,dev3,tester1,tester2,tester3,testManager';
    $demoUsers    = $this->dao->select('account,password,realname')->from(TABLE_USER)->where('account')->in($demoUsers)->andWhere('deleted')->eq(0)->andWhere('password')->eq($md5Password)->fetchAll('account');

    $link  = inlink('login');
    $link .= strpos($link, '?') !== false ? '&' : '?';
    foreach($demoUsers as $demoAccount => $demoUser)
    {
        if($demoUser->password != $md5Password) continue;
        $demoUserItems[] = a(set::href('#'), set::onclick('window.demoSubmit(this)'), set('data-account', $demoAccount), set('data-password', md5($md5Password . $this->session->rand)), $demoUser->realname);
    }
}

if($unsafeSites and !empty($unsafeSites[$zentaoDirName]))
{
    $paths     = array();
    $databases = array();
    $isXampp   = false;
    foreach($unsafeSites as $webRoot => $site)
    {
        $path = $site['path'];
        if(strpos($path, 'xampp') !== false) $isXampp = true;

        $paths[]     = $site['path'];
        $databases[] = $site['database'];
    }

    $process4Safe = $isXampp ? $lang->user->process4DB : $lang->user->process4DIR;
    $process4Safe = sprintf($process4Safe, join(' ', $isXampp ? $databases : $paths));
    jsVar('process4Safe', $process4Safe);
}
jsVar('loginTimeoutTip', $lang->user->error->loginTimeoutTip);

$imgBasePath        = $config->webRoot . 'theme/default/images/main/';
$logoVerticalMargin = !empty($config->safe->loginCaptcha) ? '80px' : '60px';
set::zui(true);

/* 明泰定制：登录页程序化海洋背景（非弹窗登录时渲染）。*/
/* MT Power custom: procedural ocean backdrop on the login page. */
if(empty($_GET['onlybody']) || $_GET['onlybody'] != 'yes')
{
    $oceanWebRoot = $config->webRoot;
    html('
<div id="ocean-bg" aria-hidden="true"></div>
<script type="importmap">{"imports":{"three":"' . $oceanWebRoot . 'js/vendor/three/three.module.js"}}</script>
<script type="module" src="' . $oceanWebRoot . 'js/ocean/login-ocean.js?v=' . $config->version . '"></script>
<style>
#ocean-bg{position:fixed;inset:0;z-index:0;overflow:hidden}
#ocean-bg canvas{display:block;width:100%;height:100%}
#ocean-bg .ocean-loading{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:rgba(255,255,255,.85);font-size:14px;letter-spacing:.1em}
#ocean-bg .ocean-error{position:absolute;left:12px;bottom:12px;color:rgba(255,255,255,.55);font-size:12px}
#ocean-bg .ocean-hint{position:absolute;right:16px;bottom:14px;padding:5px 12px;border-radius:999px;background:rgba(7,21,42,.42);color:rgba(255,255,255,.85);font-size:12px;letter-spacing:.05em;pointer-events:none;transition:opacity 1.2s ease}
#ocean-bg .ocean-hint.fade{opacity:0}
#ocean-bg .ocean-pause{position:absolute;left:16px;bottom:14px;padding:5px 14px;border:1px solid rgba(255,255,255,.35);border-radius:999px;background:rgba(7,21,42,.42);color:rgba(255,255,255,.9);font-size:12px;letter-spacing:.05em;cursor:pointer;transition:background .2s ease}
#ocean-bg .ocean-pause:hover{background:rgba(7,21,42,.68)}
#ocean-bg .ocean-pause.paused{background:rgba(31,90,168,.78);border-color:rgba(255,255,255,.55)}
#ocean-bg .ocean-tod{position:absolute;left:16px;bottom:48px;display:flex;align-items:center;gap:8px;padding:6px 14px;border:1px solid rgba(255,255,255,.25);border-radius:999px;background:rgba(7,21,42,.42)}
#ocean-bg .ocean-tod input[type=range]{width:170px;margin:0;cursor:pointer;accent-color:#3f8ef7}
#ocean-bg .ocean-tod input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(90deg,#0b1f3a 0%,#f7b733 25%,#87ceeb 50%,#f7b733 75%,#0b1f3a 100%)}
#ocean-bg .ocean-tod input[type=range]::-webkit-slider-thumb{margin-top:-5px}
#ocean-bg .ocean-tod-label{color:rgba(255,255,255,.9);font-size:12px;min-width:38px;text-align:center;font-variant-numeric:tabular-nums}
#login,#info{position:relative;z-index:1}
/* 登录页所有文字(含“静止画面”按钮、时间标签等)禁止选中复制;输入框内仍可选中以便粘贴账号密码 */
#main,#ocean-bg{-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none}
#main input,#main textarea,#ocean-bg input{-webkit-user-select:text;-moz-user-select:text;-ms-user-select:text;user-select:text}
#loginPanel{background:rgba(255,255,255,.82);backdrop-filter:blur(14px) saturate(1.3);-webkit-backdrop-filter:blur(14px) saturate(1.3);box-shadow:0 24px 70px rgba(7,21,42,.38)}
#logo-box{background-image:none!important}
</style>');
}

div
(
    setID('main'),
    setClass('no-padding'),
    div
    (
        setID('login'),
        div
        (
            setID('loginPanel'),
            div
            (
                setClass('flex items-start loginBody'),
                cell
                (
                    set::width('5/12'),
                    setID('logo-box'),
                    set::style(array('background-image' => 'url(' . $imgBasePath . $config->user->loginImg['bg'] . ')')),
                    h::img(setID('login-logo'), set::style(array('top' => $logoVerticalMargin)),  set::src($imgBasePath . $config->user->loginImg['logo']))
                ),
                cell
                (
                    set::width('7/12'),
                    setID('loginBox'),
                    div
                    (
                        setClass('header'),
                        h2(setClass('font-bold'), sprintf($lang->welcome, $app->company->name)),
                        dropdown
                        (
                            setID('langs'),
                            setClass('actions btn'),
                            set::title('Change Language/更换语言/更換語言'),
                            set::items($langItems),
                            set::menuClass('langsDropMenu'),
                            set::staticMenu(true),
                            set::trigger('hover'),
                            html($config->langs[$clientLang])
                        )
                    ),
                    $loginExpired ? p(setClass('text-danger loginExpired'), $lang->user->loginExpired) : null,
                    form
                    (
                        set::layout('grid'),
                        on::click('#submit', 'safeSubmit'),
                        set::requiredFields(false),
                        setID('loginForm'),
                        formGroup
                        (
                            set::width('full'),
                            set::label($lang->user->account),
                            set::control(array('control' => 'input', 'name' => 'account', 'id' => 'account'))
                        ),
                        formGroup
                        (
                            set::width('full'),
                            set::label($lang->user->password),
                            input(set(array('type' => 'password', 'name' => 'password', 'id' => 'password')))
                        ),
                        !empty($this->config->safe->loginCaptcha) ? formGroup
                        (
                            set::width('full'),
                            set::label($lang->user->captcha),
                            div
                            (
                                setClass('captchaBox'),
                                inputGroup
                                (
                                    input(set::name('captcha')),
                                    span(setClass('input-group-addon'), h::img(set::src($this->createLink('misc', 'captcha')), on::click('refreshCaptcha(e.target)'), set::style(array('height' => '2.1rem'))))
                                )
                            )
                        ) : null,
                        formGroup
                        (
                            setID('loginOptions'),
                            set::width('full'),
                            set::control(array('control' => 'checkList', 'items' => $lang->user->keepLogin, 'name' => 'keepLogin', 'value' => $keepLogin)),
                            a(
                                set('href', $resetLink),
                                set('class', 'resetPassword'),
                                $lang->user->forgetPassword
                            )
                        ),
                        formHidden('referer', $referer),
                        set::actions(array
                        (
                            array('text' => $lang->login, 'id' => 'submit', 'class' => 'primary', 'btnType' => 'submit'),
                            $app->company->guest ? array('text' => $lang->user->asGuest, 'class' => 'w-full not-open-url', 'url' => createLink($config->default->module)) : null
                        ))
                    )
                )
            ),
            (count($plugins['expired']) > 0 || count($plugins['expiring']) > 0) ? div
            (
                setClass('table-row-extension'),
                div
                (
                    setID('notice'),
                    setClass('alert secondary'),
                    div(setClass('content'), icon(setClass('text-secondary'), 'exclamation-sign'), html($expiredCountTips))
                )
            ) : null,
            empty($demoUsers) ? null : div
            (
                setClass('footer'),
                span($lang->user->loginWithDemoUser),
                $demoUserItems
            )
        ),
        div
        (
            setID('info'),
            div
            (
                setID('poweredby'),
                ($unsafeSites && !empty($unsafeSites[$zentaoDirName])) ? div(a(setClass('showNotice'), set::href('###'), on::click('showNotice'), $lang->user->notice4Safe)) : null,
                $config->checkVersion ? h::iframe(setID('updater'), setClass('hidden'), set::src(createLink('misc', 'checkUpdate', "sn=$sn"))) : null
            )
        )
    )
);

render('pagebase');
