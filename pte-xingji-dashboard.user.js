// ==UserScript==
// @name         PTE猩际 全能练习报表 (RS+WFD+DI+SGD)
// @namespace    http://tampermonkey.net/
// @version      6.0
// @description  支持四种题型，完美解决刚考完新纪录不实时统计的问题
// @author       
// @match        *://*.ptexj.com/*
// @grant        GM_setValue
// @grant        GM_getValue
// ==/UserScript==

/* jshint esversion: 8 */

(function() {
    'use strict';

    const STORAGE_KEY = 'ptexj_all_data_v1';

    function getStoredData() {
        let data = GM_getValue(STORAGE_KEY, { RS: {}, WFD: {}, DI: {}, SGD: {} });
        ['RS', 'WFD', 'DI', 'SGD'].forEach(key => { if (!data[key]) data[key] = {}; });
        return data;
    }

    function cyrb53(str, seed = 0) {
        let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
        for (let i = 0, ch; i < str.length; i++) {
            ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1>>>16), 2246822507) ^ Math.imul(h2 ^ (h2>>>13), 3266489909);
        h2 = Math.imul(h2 ^ (h2>>>16), 2246822507) ^ Math.imul(h1 ^ (h1>>>13), 3266489909);
        return 4294967296 * (2097151 & h2) + (h1>>>0);
    }

    function formatDate(dateObj) {
        let yyyy = dateObj.getFullYear();
        let mm = String(dateObj.getMonth() + 1).padStart(2, '0');
        let dd = String(dateObj.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    function calcTruncatedMean(scoresArray) {
        if (scoresArray.length === 0) return { avg: 0, count: 0, dropped: 0 };
        let n = scoresArray.length;
        let dropCount = Math.floor(n * 0.1);
        let sorted = [...scoresArray].sort((a, b) => a - b);
        let validScores = sorted.slice(dropCount, n - dropCount);
        let sum = validScores.reduce((a, b) => a + b, 0);
        return {
            avg: (sum / validScores.length).toFixed(1),
            count: n,
            dropped: dropCount * 2
        };
    }

    // --- 核心强化版抓取引擎 ---
    function scanAndExtractData() {
        let data = getStoredData();
        let updated = false;
        let bodies = document.querySelectorAll('.body:not([data-tracked="true"])');

        bodies.forEach(body => {
            let dateStr = null;
            let dateSpan = body.querySelector('span[class*="Date"]');
            if (dateSpan) dateStr = dateSpan.innerText.trim();

            let scoreStr = "";
            body.querySelectorAll('span').forEach(span => {
                if (span.innerText.includes('分') && span.innerText.includes('/')) scoreStr = span.innerText;
            });

            if (!dateStr || !scoreStr) return;
            let match = scoreStr.match(/(\d+)\/(\d+)分/);
            if (!match) return;

            let getScore = parseInt(match[1], 10);
            let maxScore = parseInt(match[2], 10);

            let audio = body.querySelector('audio');
            let richText = body.querySelector('[class*="SdRichTextSpan"]');

            let type = null, qId = null, finalValue = 0, borderColor = "";

            // --- 判别逻辑强化 ---
            if (audio && audio.src && maxScore === 90) {
                // 1. 尝试匹配历史记录格式 (如 RS370)
                let idMatch = audio.src.match(/(RS|DI|SGD)(\d+)/i);
                if (idMatch) {
                    type = idMatch[1].toUpperCase();
                    qId = type + idMatch[2];
                } else {
                    // 2. 尝试匹配刚考完的新记录临时格式 (如 /repeat_sentences/431/...wav)
                    // 从界面文本抓取题型
                    let typeMatch = body.innerText.match(/(RS|DI|SGD)\s/i);
                    // 从临时 URL 提取文件夹名字作为数字 ID
                    let numMatch = audio.src.match(/\/(\d+)\/[^/]+\.wav/i);

                    if (typeMatch && numMatch) {
                        type = typeMatch[1].toUpperCase();
                        qId = type + numMatch[1];
                    }
                }

                if (type && qId) {
                    finalValue = getScore;
                    if (type === 'RS') borderColor = "#00c48f";
                    if (type === 'DI') borderColor = "#722ed1";
                    if (type === 'SGD') borderColor = "#fa8c16";
                }
            }
            else if (richText || maxScore !== 90) {
                type = 'WFD';
                let textContent = richText ? richText.innerText.trim() : body.innerText.replace(/\d+\/\d+分/g, '').trim();
                qId = "WFD_" + cyrb53(textContent);
                finalValue = parseFloat(((getScore / maxScore) * 100).toFixed(1));
                borderColor = "#1890ff";
            }

            // 存入数据并标记
            if (type && qId) {
                if (!data[type][dateStr]) data[type][dateStr] = {};
                if (!data[type][dateStr][qId] || finalValue > data[type][dateStr][qId]) {
                    data[type][dateStr][qId] = finalValue;
                    updated = true;
                }
                body.setAttribute('data-tracked', 'true');
                body.style.borderLeft = `3px solid ${borderColor}`;
            }
        });

        if (updated) GM_setValue(STORAGE_KEY, data);
    }

    function getDiffHtml(todayAvg, yesterdayAvg, isPercent) {
        let unit = isPercent ? '%' : '分';
        let diff = (todayAvg - yesterdayAvg).toFixed(1);
        if (diff > 0) return `<span style="color:#f5222d; font-weight:bold;">+${diff}${unit}</span>`;
        if (diff < 0) return `<span style="color:#1890ff; font-weight:bold;">${diff}${unit}</span>`;
        return `<span style="color:#8c8c8c; font-weight:bold;">持平</span>`;
    }

    function buildCard(type, title, todayStats, yesterdayStats, icon, isPercent, themeColor, bgColor, borderColor) {
        let diffHtml = yesterdayStats.count > 0 ? getDiffHtml(todayStats.avg, yesterdayStats.avg, isPercent) : '<span style="color:#8c8c8c; font-size:11px;">无昨日数据</span>';
        let unit = isPercent ? '%' : '分';
        let val = todayStats.count > 0 ? todayStats.avg : '--';

        return `
            <div style="background:${bgColor}; border:1px solid ${borderColor}; padding:12px; border-radius:8px; display:flex; flex-direction:column; justify-content:space-between;">
                <div style="font-size:12px; color:${themeColor}; font-weight:bold; display:flex; justify-content:space-between;">
                    <span>${icon} ${title}</span>
                    <span style="font-size:11px; color:#888;">练:${todayStats.count}题</span>
                </div>
                <div style="margin:8px 0; display:flex; align-items:baseline; gap:5px;">
                    <span style="font-size:26px; font-weight:bold; color:#333;">${val}</span>
                    <span style="font-size:12px; color:#888;">${val !== '--' ? unit : ''}</span>
                </div>
                <div style="font-size:12px;">${diffHtml}</div>
            </div>
        `;
    }

    function showDashboard() {
        if(document.getElementById('ptexj-dashboard')) return;

        let data = getStoredData();
        let todayObj = new Date();
        let yesterdayObj = new Date(todayObj);
        yesterdayObj.setDate(yesterdayObj.getDate() - 1);

        let dToday = formatDate(todayObj), dYest = formatDate(yesterdayObj);

        let stats = {};
        ['RS', 'WFD', 'DI', 'SGD'].forEach(t => {
            stats[t] = {
                today: calcTruncatedMean(data[t][dToday] ? Object.values(data[t][dToday]) : []),
                yest: calcTruncatedMean(data[t][dYest] ? Object.values(data[t][dYest]) : [])
            };
        });

        let dayOfWeek = todayObj.getDay();
        let monday = new Date(todayObj.setDate(todayObj.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)));
        let weekHtml = "";

        for (let i = 0; i < 7; i++) {
            let d = new Date(monday);
            d.setDate(monday.getDate() + i);
            let dStr = formatDate(d);

            let dailyText = [];
            if (data.RS[dStr]) dailyText.push(`<span style="color:#00c48f;">RS:${calcTruncatedMean(Object.values(data.RS[dStr])).avg}</span>`);
            if (data.WFD[dStr]) dailyText.push(`<span style="color:#1890ff;">WFD:${calcTruncatedMean(Object.values(data.WFD[dStr])).avg}%</span>`);
            if (data.DI[dStr]) dailyText.push(`<span style="color:#722ed1;">DI:${calcTruncatedMean(Object.values(data.DI[dStr])).avg}</span>`);
            if (data.SGD[dStr]) dailyText.push(`<span style="color:#fa8c16;">SGD:${calcTruncatedMean(Object.values(data.SGD[dStr])).avg}</span>`);

            if (dailyText.length > 0) {
                weekHtml += `
                    <div style="border-bottom:1px solid #eee; padding:6px 0; font-size:12px;">
                        <span style="font-weight:bold; color:#555; display:inline-block; width:85px;">📅 ${dStr}</span>
                        ${dailyText.join('<span style="color:#ccc; margin:0 4px;">|</span>')}
                    </div>
                `;
            }
        }

        let html = `
            <div id="ptexj-dashboard" style="position:fixed; top:50%; left:50%; transform:translate(-50%, -50%);
                 background:#fff; padding:20px; border-radius:12px; box-shadow:0 10px 50px rgba(0,0,0,0.3);
                 z-index:100000; width:460px; font-family:sans-serif;">

                <h3 style="margin-top:0; color:#333; border-bottom:1px solid #eee; padding-bottom:10px;">🏆 PTE 全能看板 (今日战况)</h3>

                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom:15px;">
                    ${buildCard('RS', 'RS 均分', stats.RS.today, stats.RS.yest, '🎙️', false, '#00a87a', '#f0fbf7', '#b7ebd6')}
                    ${buildCard('WFD', 'WFD 正确率', stats.WFD.today, stats.WFD.yest, '✍️', true, '#096dd9', '#f0f7ff', '#bae0ff')}
                    ${buildCard('DI', 'DI 均分', stats.DI.today, stats.DI.yest, '📊', false, '#531dab', '#f9f0ff', '#d3adf7')}
                    ${buildCard('SGD', 'SGD 均分', stats.SGD.today, stats.SGD.yest, '🗣️', false, '#d46b08', '#fff7e6', '#ffd591')}
                </div>

                <div style="background:#fafafa; border:1px solid #e8e8e8; padding:12px; border-radius:8px; margin-bottom:15px;">
                    <div style="margin-bottom:8px; font-size:13px; font-weight:bold; color:#555;">📅 本周各科去极值明细</div>
                    <div style="max-height:120px; overflow-y:auto; border-top:1px dashed #ddd; padding-top:5px;">
                        ${weekHtml || '<div style="color:#999; text-align:center; margin-top:10px;">本周暂无练习数据，加油鸭！</div>'}
                    </div>
                </div>

                <button id="ptexj-close-btn" style="width:100%; padding:10px; background:#333;
                        color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">关闭看板</button>
            </div>
            <div id="ptexj-mask" style="position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.5); z-index:99999;"></div>
        `;

        document.body.insertAdjacentHTML('beforeend', html);

        document.getElementById('ptexj-close-btn').onclick = () => {
            document.getElementById('ptexj-dashboard').remove();
            document.getElementById('ptexj-mask').remove();
        };
        document.getElementById('ptexj-mask').onclick = document.getElementById('ptexj-close-btn').onclick;
    }

    setInterval(() => {
        scanAndExtractData();
        if (!document.getElementById('ptexj-all-btn')) {
            let btn = document.createElement('div');
            btn.id = 'ptexj-all-btn';
            btn.innerHTML = '🏆 全能看板';
            btn.style.cssText = `
                position: fixed; right: 25px; bottom: 80px; background: #333; color: #fff;
                padding: 12px 18px; border-radius: 30px; cursor: pointer; font-weight: bold;
                box-shadow: 0 4px 15px rgba(0,0,0,0.3); z-index: 99998; user-select: none;
                transition: transform 0.2s; font-size: 14px;
            `;
            btn.onmouseover = () => btn.style.transform = 'scale(1.05)';
            btn.onmouseout = () => btn.style.transform = 'scale(1)';
            btn.onclick = showDashboard;
            document.body.appendChild(btn);
        }
    }, 1500);

})();