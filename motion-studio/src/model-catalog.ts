export const noModelId = 'none';

const sources = [
  ['summer-uniform-v2', '夏日制服（V2 过审站姿）', '02-summer-v2.glb', 15480188, '6868caa447cd7034a28a672d336c36868e00646d24a3ea743dba956338b4a105'],
  ['kimono-v2', '和服（V2 过审站姿）', '01-kimono-v2.glb', 32461764, '555c3ed9c171e7e45329a7b4bbfb64636a4fae43c6442c72610696e166d26571'],
  ['swimsuit-v2', '泳装（V2 过审站姿）', '03-swimsuit-v2.glb', 20447768, 'a2af9054a73a06be232ca823ded8403885a903e5bc4f8209654bd83971995919'],
  ['winter-uniform-v2', '冬季制服（V2 过审站姿）', '04-winter-v2.glb', 22494736, 'd369a61e50dbb19dbe8501c445866ecc8cc8c0cb2c8790cef2907176f8e564ea'],
  ['qipao-v2', '黑色旗袍（V2 过审站姿）', '05-qipao-v2-fixed.glb', 14531104, '44a864b8de2c356627a9f05d77d31eb09d3c2175483e3aab5e2d1c8cbdd45976'],
  ['twin-tail-v2', '双马尾（V2 过审站姿）', '06-twin-tail-v2.glb', 13596644, '9a4c3cd9131286a20de1cfe8540d3f6a7210a29525279a0a16302e6f322306ed'],
  ['beret-v2', '贝雷帽（V2 过审站姿）', '07-beret-v2.glb', 19561760, 'e03da6dfd5d563865382e9366fdfcaf03c84bbc610ee3d07418672366a60e19d'],
  ['ivory-coat-v2', '象牙大衣（V2 过审站姿）', '08-ivory-v2.glb', 14325692, '2fa8662d92cc507ebc69a50efbe9808a80979f4746e51e20ef8a1538e45ac647'],
  ['ice-hooded-winter-v2', '冰蓝连帽冬装（V2 过审站姿）', '09-ice-v2.glb', 14163048, '94e35a542494a30accddb3801c387af9cd9b0d30ec8128fb1a78102ea0323d69'],
  ['yukino-04-v1', '蓝色花纹和服', 'Yukino04_UVPartsClean_PORTABLE.glb', 10005444, '9ef2b66ab0bff9c1d93750231b0da31731f98a00c5b8c4bac170fc3c9dbf3689'],
  ['yukino-03-v1', '白色连体泳装蓝蝴蝶结', 'Yukino03_UVDomainRepair.glb', 9885224, '85883a14231a7305b9202ccd179f4e3fe1d7a007ff57d7ea41542e04d5f9175d'],
  ['yukino-07-v1', '原校服黄背心（季节未标注）', 'Yukino07_UVDomainRepair.glb', 9882096, '35ee6553bc0023053cd40b830eb9603d8107904531c4014f79433ff3f8013ae5'],
  ['yukino-02-v1', '蓝色开衫贝雷帽', 'Yukino02_UVDomainRepair.glb', 11413596, 'f5c034e7331ebae979081b46b6aa725a148d59a01d8cf7b1eadede3004df1d8b'],
  ['yukino-05-v1', '黑色蕾丝裙', 'Yukino05_UVDomainRepair.glb', 13369772, 'e172b3718f4199e10ecd7f5568cd481b041133223a6f3c1c3056d4499e162c59'],
  ['yukino-06-v1', '黑白女仆红蝴蝶结', 'Yukino06_UVPartsClean_PORTABLE.glb', 11691392, 'b2fd939ecbeffab7844909b05f361895aac291e54c16b5cfb1715ee9d8c0a3f6'],
  ['yukino-07-walk14-preview', '黄背心校服·原地慢步（评审版）', 'Yukino07_CMUWalk14_V6_REVIEW.glb', 10175144, '44cdaf1b970662e0a1c3aac1545e515047bf1cfb6bed0ac83b4d2c8b16a88866'],
] as const;

export const models = sources.map(([id, label, filename, bytes, sha256]) => ({
  id, label, filename, bytes, sha256,
  url: `/models/${filename}`,
  path: `public/characters/${filename}`,
}));
