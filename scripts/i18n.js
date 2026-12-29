/*
 * English is primary; optional Chinese assistance is a device-local UI setting.
 * Note contents are never translated or sent to a translation service.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MusingsI18n=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const phrases={
    'Private notebook':'私人笔记本','Local notebook':'本地笔记本',
    'Offline · drafts local':'离线 · 草稿保存在本机','Synced':'已同步','Connecting…':'连接中…',
    'Connecting securely…':'正在安全连接…','Verifying notebook access…':'正在验证访问权限…',
    'Sign in to your Musings account.':'登录你的 Musings 账户。',
    'This notebook is stored on this device.':'笔记保存在当前设备。',
    'Unable to access this notebook. Check your account and database permissions.':'无法访问笔记本，请检查账户和数据库权限。',
    'Connection unavailable. Retry to sign in.':'连接不可用，请重试登录。',
    'New musing':'新建笔记','Edit musing':'编辑笔记','Revisit':'回看','Apply':'运用',
    'No matching musings.':'未找到匹配笔记。','Try another word, date or number.':'试试其他关键词、日期或编号。',
    'A blank page.':'暂无笔记。','No musings to revisit.':'暂无可回看的笔记。',
    'Revisit recorded.':'回看已记录。','Application recorded.':'运用已记录。',
    'Musing deleted.':'笔记已删除。','Copied.':'已复制。','Saved.':'已保存。',
    'Pause':'暂停','Resume':'继续','Sound: on':'声音：开','Sound: off':'声音：关',
    'No musings to play.':'暂无可播放的笔记。','Reading unavailable. Playing silently.':'朗读不可用，正在静音播放。',
    'No on-device Chinese voice is available. Playing silently.':'设备没有可用的本地中文语音，正在静音播放。',
    'No on-device English voice is available. Playing silently.':'设备没有可用的本地英语语音，正在静音播放。',
    'Draft saved on this device':'草稿保存在当前设备',
    'Draft could not be stored — keep this window open.':'无法保存草稿，请保持窗口打开。',
    'Number assigned on save':'保存时分配编号','Saving…':'保存中…','Save':'保存',
    'Write a thought before saving.':'请先输入笔记内容。',
    'Enter your email and password.':'请输入邮箱和密码。',
    'Invalid Musings backup.':'无效的 Musings 备份。',
    'Copy is unavailable in this browser.':'当前浏览器不支持复制。',
    'Unable to copy.':'无法复制。',
    'This musing no longer exists.':'这条笔记已不存在。',
    'This musing has changed. Reopen it before deleting.':'笔记已发生变化，请重新打开后删除。',
    'This day has reached 9999 musings.':'今日已达到 9999 条笔记上限。',
    'An older unsaved draft exists. Restore its text over the latest version for manual reconciliation? Cancel to open the current version.':'发现旧草稿。是否恢复草稿文本以便手动合并？取消则打开最新版本。'
  };
  function translation(text){
    const value=String(text||'');
    if(Object.hasOwn(phrases,value))return phrases[value];
    if(value.startsWith('Signed in as '))return '已登录';
    if(value.endsWith('Number assigned on save'))return '保存时分配编号';
    const imported=value.match(/^Imported (\d+) musings\. Existing IDs were skipped\.$/);
    if(imported)return '已导入 '+imported[1]+' 条笔记，已跳过重复记录。';
    const prompt=value.match(/^Import (\d+) musings into this (?:synced|local) notebook\? Existing IDs will be skipped\.$/);
    if(prompt)return '导入 '+prompt[1]+' 条笔记？重复记录将被跳过。';
    if(value.includes('Your draft remains on this device.'))return '操作未完成，草稿仍保存在当前设备。';
    if(value.includes('Firebase:')||value.includes('Permission denied'))return '操作未完成，请检查英文提示及账户权限。';
    return '';
  }
  function mark(element,cn){
    if(!element)return element;
    if(cn)element.dataset.cn=cn;
    else if(element.dataset)delete element.dataset.cn;
    return element;
  }
  function setText(element,text,cn=translation(text)){
    element.textContent=text;
    mark(element,cn);
    return element;
  }
  function create({doc,storage,key}){
    let enabled=false;
    try{enabled=storage().getItem(key)==='true'}catch{}
    const button=doc.getElementById('cn-toggle');
    function update(){
      doc.body?.classList?.toggle('cn-on',enabled);
      button?.setAttribute('aria-pressed',String(enabled));
      if(button){
        button.title=enabled?'Hide Chinese assistance':'Show Chinese assistance';
        button.setAttribute('aria-label',button.title);
      }
      for(const option of doc.querySelectorAll?.('option[data-en][data-cn]')||[]){
        option.textContent=option.dataset.en+(enabled?' · '+option.dataset.cn:'');
      }
      for(const input of doc.querySelectorAll?.('[data-en-placeholder][data-cn-placeholder]')||[]){
        input.placeholder=input.dataset.enPlaceholder+(enabled?' · '+input.dataset.cnPlaceholder:'');
      }
    }
    function toggle(){
      enabled=!enabled;
      try{storage().setItem(key,String(enabled))}catch{}
      update();
      return enabled;
    }
    if(button)button.onclick=toggle;
    update();
    return {
      enabled:()=>enabled,toggle,update,
      prompt:(text,cn=translation(text))=>enabled&&cn?text+'\n\n'+cn:text
    };
  }
  return {translation,mark,setText,create};
});
