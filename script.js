// 初回データ取得と初期化
async function initData() {
    const gridContainer = document.getElementById('grid-container');
    gridContainer.innerHTML = '<div class="loading">データを読み込み中...</div>';
    try {
        const recordData = await fetchRecordJson("record.json");
        const processedData = processRecordJson(recordData);
        renderPlates(processedData);
        const gridContainer = document.getElementById('grid-container');
        const plates = gridContainer.querySelectorAll('.plate');
        const plateCount = plates.length;
        let plateWidth = plates[0].offsetWidth + parseFloat(getComputedStyle(gridContainer).gap || 0);
        gridContainer.scrollLeft = plateWidth * Math.round(plateCount * Math.random());

    } catch (error) {
        gridContainer.innerHTML = `<div class="error">データの取得に失敗しました: ${error.message}</div>`;
    }
}

// データのみ再取得
async function reloadData() {
    const recordData = await fetchRecordJson("record.json");
    const processedData = processRecordJson(recordData);
    updatePlates(processedData);

}


// record.jsonからデータを取得
async function fetchRecordJson(filename) {
    // キャッシュ無効化のため、クエリパラメータにタイムスタンプを付与
    const url = `${filename}?t=${Date.now()}`;
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
        throw new Error(`データ取得エラー: ${response.status} ${response.statusText}`);
    }
    const result = await response.json();
    return result;
}
// record.jsonのデータをplates用に整形
function processRecordJson(recordData) {
    // recordDataは { "1": { team_record, status, id }, ... } の形式
    return Object.entries(recordData).map(([teamNumber, info]) => {
        // 画像URLはGoogle Drive IDから生成
        let imageUrl = info.id ? `./webp/${info.id}.webp` : '';
        return {
            teamNumber: teamNumber,
            record: info.team_record ?? '未記録',
            imageUrl: imageUrl
        };
    });
}


// プレートをレンダリング
function renderPlates(data) {
    const gridContainer = document.getElementById('grid-container');
    gridContainer.innerHTML = '';

    // 32班分のプレートを生成
    const plates = [];
    // 継ぎ目が目立たないよう16〜32班を先に配置
    for (let i = 17; i <= 32; i++) {
        const teamData = data.find(d => d.teamNumber === i.toString()) || {
            teamNumber: i.toString(),
            record: '未記録',
            imageUrl: ''
        };
        const plate = createPlate(teamData);
        plates.push(plate);
    }
    for (let i = 1; i <= 16; i++) {
        const teamData = data.find(d => d.teamNumber === i.toString()) || {
            teamNumber: i.toString(),
            record: '未記録',
            imageUrl: ''
        };
        const plate = createPlate(teamData);
        plates.push(plate);
    }

    // 循環スクロール用に先頭・末尾に複製を追加
    const cloneCount = 32; // 端に複製するplate数
    for (let i = plates.length - cloneCount; i < plates.length; i++) {
        const clone = plates[i].cloneNode(true);
        clone.classList.add('clone');
        gridContainer.appendChild(clone);
    }
    plates.forEach(plate => gridContainer.appendChild(plate));
    for (let i = 0; i < cloneCount; i++) {
        const clone = plates[i].cloneNode(true);
        clone.classList.add('clone');
        gridContainer.appendChild(clone);
    }
    // スクロールイベント登録
    gridContainer.addEventListener('scroll', updateActivePlate, { passive: true });
    gridContainer.addEventListener('scroll', handleCircularScroll, { passive: true });
}
// 既存プレートを最新データで画像更新
function updatePlates(data) {
    const gridContainer = document.getElementById('grid-container');
    const plates = gridContainer.querySelectorAll('.plate');
    plates.forEach(plate => {
        // plateの班番号を取得
        const teamNumber = plate.querySelector('.plate-number').textContent.replace('班', '');
        // 最新データを取得
        const teamData = data.find(d => d.teamNumber === teamNumber) || {
            teamNumber: teamNumber,
            record: '未記録',
            imageUrl: ''
        };
        // 画像更新

        if (teamData.imageUrl !== "") {
            const imageContainer = plate.querySelector('.image-container');

            // 既存の「no-image」要素があれば削除
            const noImageDiv = imageContainer.querySelector('.no-image');
            if (noImageDiv) {
                imageContainer.removeChild(noImageDiv);
            }

            let img = imageContainer.querySelector('img');
            if (!img) {
                img = document.createElement('img');
                img.className = 'plate-image';
                imageContainer.appendChild(img);
            }
            img.src = teamData.imageUrl;
            img.alt = `${teamData.teamNumber}班の画像`;
            img.onerror = function () {
                this.style.display = 'none';
                const noImageDiv = document.createElement('div');
                noImageDiv.className = 'plate-image no-image';
                noImageDiv.textContent = 'Please wait...';
                this.parentNode.replaceChild(noImageDiv, this);
            };
        }

        // 記録更新
        const recordDiv = plate.querySelector('.plate-record');
        recordDiv.textContent = teamData.record === '未記録' ? '未記録' : `${teamData.record} cm`;
    });
}


// 循環スクロール処理
function handleCircularScroll() {
    const gridContainer = document.getElementById('grid-container');
    const plates = gridContainer.querySelectorAll('.plate');
    const clones = gridContainer.querySelectorAll('.clone');
    const plateCount = plates.length - clones.length; // 32 
    const triggerPoint = 5

    if (plateCount === 0) return;

    // 先頭・末尾の複製plateの幅
    let plateWidth = plates[0].offsetWidth + parseFloat(getComputedStyle(gridContainer).gap || 0);
    let fullLength = plateWidth * plateCount;
    let scrollMin = plateWidth * (triggerPoint);
    let scrollMax = fullLength * 2.5;

    if (gridContainer.scrollLeft < scrollMin) {
        // 先頭複製から本体末尾へジャンプ
        gridContainer.scrollLeft += fullLength * 2;
    } else if (gridContainer.scrollLeft > scrollMax) {
        // 末尾複製から本体先頭へジャンプ
        gridContainer.scrollLeft -= fullLength * 2;
    }

}

// 個別のプレートを作成
function createPlate(data) {

    const plate = document.createElement('div');
    plate.className = 'plate';

    // 班番号
    const number = document.createElement('div');
    number.className = 'plate-number';
    number.textContent = `${data.teamNumber}班`;

    // 画像
    let imageElement;
    if (data.imageUrl) {
        imageElement = document.createElement('div');
        imageElement.className = 'image-container';
        const img = document.createElement('img');
        img.className = 'plate-image';
        img.src = data.imageUrl;
        img.alt = `${data.teamNumber}班の画像`;
        img.onerror = function () {
            this.style.display = 'none';
            const noImageDiv = document.createElement('div');
            noImageDiv.className = 'plate-image no-image';
            noImageDiv.textContent = 'Please wait...';
            this.parentNode.replaceChild(noImageDiv, this);
        };
        imageElement.appendChild(img);
    } else {
        imageElement = document.createElement('div');
        imageElement.className = 'image-container';
        let noImg = document.createElement('div');
        noImg.className = 'no-image';
        noImg.textContent = 'No Image';
        imageElement.appendChild(noImg);
    }

    // 記録
    const record = document.createElement('div');
    record.className = 'plate-record';
    record.textContent = data.record === '未記録' ? '未記録' : `${data.record} cm`;

    plate.appendChild(number);
    plate.appendChild(imageElement);
    plate.appendChild(record);

    return plate;
}

let activatedPlateNum = null;
// 拡大処理するプレートの計算
function updateActivePlate() {
    const gridContainer = document.getElementById('grid-container');
    const plates = gridContainer.querySelectorAll('.plate');
    const containerRect = gridContainer.getBoundingClientRect();
    const center = containerRect.left + containerRect.width / 2;

    let activatedIndex = null;
    let dist_min = Infinity;
    plates.forEach((plate, i) => {
        const rect = plate.getBoundingClientRect();
        const plateCenter = rect.left + rect.width / 2;
        const dist = Math.abs(center - plateCenter);
        if (dist < dist_min) {
            dist_min = dist;
            activatedIndex = i;
        }
    });



    plates.forEach((plate, i) => {
        if (i % 32 === activatedIndex % 32) {
            plate.classList.add('active');
        } else {
            plate.classList.remove('active');
        }
    });
}

window.addEventListener('resize', updateActivePlate);


window.addEventListener('DOMContentLoaded', async () => {
    await initData();
    setInterval(reloadData, 1000);
});