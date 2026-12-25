// 词汇表 / 生词本（全 7 册合并版）
(function(){
  var MB = window.MB;
  var G = window.GLOSSARY || {};
  var list = Object.keys(G).map(function(k){ return {w:k, zh:G[k][0], pos:G[k][1], cat:G[k][2]}; });
  var CATNAME = {term:'物理术语', cmd:'题干指令词', common:'常用词', basic:'基础词'};
  var qs = new URLSearchParams(location.search);
  var st = {cat:'all', q:'', tab: qs.get('tab') === 'wb' ? 'wb' : 'all'};

  function esc(s){ return MB.esc(s); }

  function render(){
    var host = document.getElementById('vlist');
    var h = '';
    var q = st.q.toLowerCase();

    if (st.tab === 'wb'){
      var keys = Object.keys(MB.store.wb || {}).sort();
      if (q){
        keys = keys.filter(function(k){
          var g = G[k];
          return k.toLowerCase().indexOf(q) >= 0 || (g && g[0].indexOf(st.q) >= 0);
        });
      }
      document.getElementById('vcount').textContent = keys.length + ' 个生词';
      if (!keys.length){
        host.innerHTML = '<p style="color:#7b8794;font-size:14px">' +
          (q ? '生词本中没有匹配的词条。' : '生词本还是空的。做题时点击任意英文单词即可加入。') + '</p>';
        return;
      }
      h = '<div class="wbg">';
      keys.forEach(function(k){
        var g = G[k] || MB.lookup(k);
        h += '<div class="wcard">' +
             '<div class="wtop-row"><b>' + esc(k) + '</b><button class="wb-del" type="button" data-w="' + esc(k) + '" title="移出生词本">×</button></div>' +
             '<span>' + esc(g ? g[0] : '') + '</span>' +
             '<i>' + esc(g ? g[1] : '') + '</i></div>';
      });
      h += '</div>';
      host.innerHTML = h;
      host.querySelectorAll('.wb-del').forEach(function(btn){
        btn.addEventListener('click', function(){
          var w = btn.getAttribute('data-w');
          delete MB.store.wb[w];
          MB.save();
          render();
        });
      });
      return;
    }

    var arr = list.filter(function(x){
      if (st.cat !== 'all' && x.cat !== st.cat) return false;
      if (!q) return true;
      return x.w.indexOf(q) >= 0 || x.zh.indexOf(st.q) >= 0;
    });
    arr.sort(function(a,b){ return a.w < b.w ? -1 : 1; });
    h = '<div class="vgrid">';
    arr.forEach(function(x){
      var inwb = !!MB.store.wb[x.w];
      h += '<div class="vcard"><div class="vw">' + esc(x.w) + '<i>' + esc(x.pos) + '</i>' +
           '<em>' + esc(CATNAME[x.cat] || '') + '</em></div>' +
           '<div class="vz">' + esc(x.zh) +
           '<button class="vadd' + (inwb ? ' on' : '') + '" type="button" data-w="' + esc(x.w) + '">' + (inwb ? '✔ 已收' : '＋ 生词本') + '</button></div></div>';
    });
    h += '</div>';
    host.innerHTML = h;
    document.getElementById('vcount').textContent = arr.length + ' 个词条';
    host.querySelectorAll('.vadd').forEach(function(btn){
      btn.addEventListener('click', function(){
        var w = btn.getAttribute('data-w');
        if (MB.store.wb[w]){ delete MB.store.wb[w]; }
        else { MB.store.wb[w] = 1; if (MB.studyEmit) MB.studyEmit('recordWord', w); }
        MB.save();
        render();
      });
    });
  }

  function bind(){
    document.querySelectorAll('.tabs button').forEach(function(b){
      b.classList.toggle('on', b.getAttribute('data-tab') === st.tab);
      b.addEventListener('click', function(){
        st.tab = b.getAttribute('data-tab');
        document.querySelectorAll('.tabs button').forEach(function(x){ x.classList.remove('on'); });
        b.classList.add('on');
        render();
      });
    });
    document.querySelectorAll('.cfilters button').forEach(function(b){
      b.addEventListener('click', function(){
        st.cat = b.getAttribute('data-cat');
        document.querySelectorAll('.cfilters button').forEach(function(x){ x.classList.remove('on'); });
        b.classList.add('on');
        render();
      });
    });
    document.getElementById('vsearch').addEventListener('input', function(){ st.q = this.value.trim(); render(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ bind(); render(); });
  else { bind(); render(); }
})();
