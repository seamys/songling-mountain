# 松岭山居 · 素材来源与署名

本页按当前 `assets/`、导入脚本和旧版制作记录整理。许可标记仅针对相应的上游素材。现有资料没有给整个游戏或美术包指定统一的再分发许可。

## 人物与服装

人体数据和系统素材来自 **MakeHuman Community**。原始数据的版权说明列有 Data Collection AB 及项目贡献者。下列名称对应旧版角色导出脚本 `bake.py` 所用的源文件。

| 游戏文件 | 来源与处理 |
| --- | --- |
| `assets/player/resident.json` | [MakeHuman 数据目录](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data)中的 hm08 基础网格、体型数据、默认骨骼和权重，以及下列系统素材的网格。项目调整了体型、衣物贴合和蒙皮，导出 64 根骨骼与 6 个网格部件。 |
| `outfit.webp`、`weave.webp`、`pockets.webp` | `male_casualsuit01` 的颜色、法线和环境光遮蔽贴图。 |
| `shoes.webp`、`hair.webp` | `shoes02` 鞋和 `short02` 短发。 |
| `eyes.webp`、`brows.webp`、`skin.webp` | `low-poly` 眼睛与 `brown_eye` 贴图、`eyebrow004` 眉毛、`middleage_caucasian_male` 皮肤材质。 |

基础网格、体型文件、骨骼和权重的本地源文件均标有 CC0。服饰、五官、头发和皮肤素材取自 [MakeHuman 系统素材说明页](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) 所列的 [CC0 资源包](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip)。对应的模型、服装或材质描述文件标有 CC0。独立纹理的出处依据资源包和导出脚本记录。上游链接未固定到具体提交，重新制作时请保留所用版本的版权与许可说明。

## 工作室与山林

工作室参考了 [The Safehouse 的 1:00:43 画面](https://www.youtube.com/watch?v=4N_-54bbP0M&t=3643s)。项目在 Blender 中搭建室内模型，另用代码生成别墅、地形、植被和车辆。当前资源包未收录原视频、对照截图或原片音轨。早期山景生成曾使用这一帧作视觉参考。

| 游戏资源 | 制作记录 |
| --- | --- |
| `assets/study/parts.json`、`room-*.bin` | 工作室的 Blender 导出模型经 `tools/import-assets.mjs` 裁去旧窗景等节点，压缩后分片。模型内嵌 31 张贴图。旧版 `fabrics.py` 和 `terminals.py` 绘制了地毯、笔记、键帽、铭牌、屏幕及面板磨损。档案拼图 `archive` 由 OpenAI ImageGen 生成，另有下列木石纹理。 |
| `assets/world/granite.webp`、`walnut.webp`、`juniper.webp` | 花岗岩、胡桃木和杜松，旧物版《纹理》记录为 OpenAI ImageGen 生成。 |
| `assets/world/granite-sierra.webp` | 旧物版《山景提示词》记录了使用参考帧生成山景的过程。深林版从中取岩坡区域，用于三维地形。 |
| `assets/world/conifers.webp`、`bough.webp` | 深林版《深林素材》记录为 OpenAI ImageGen 生成的针叶树图集和松枝透明贴图。 |

| `assets/reflections/view-0.webp` 至 `view-5.webp` | 通过 `tools/bake.mjs` 在游戏自己的三维山林场景中预渲染的反射六面图，用在外墙玻璃和车窗上。修改林地或环境光后可重新烘焙。 |

## 渲染、声音与飞行界面

- **Three.js**（© 2010–2026 three.js authors）当前版本为 `0.187.0`，采用 MIT 许可证。构建脚本会将版权声明和许可全文写入网页版和离线版的 HTML 注释。重新打包或压缩页面时请保留这些文字。
- 游戏音效由 `src/audio/sound.js` 使用 Web Audio 实时合成。FPV 画面中的点阵字符与符号由 `src/flight/osd.js` 绘制。Betaflight OSD 是界面风格参考，RadioMaster 是遥控器兼容性说明。游戏未打包这两个项目或品牌的固件。

## 发布前仍需核对

现有制作记录能说明参考画面、生成贴图和模型的来源，未提供原片方对本游戏的授权文件，也未列出整套工作室模型和生成图像可对外转授的范围。旧版脚本还使用系统字体绘制了部分已烘焙的设备文字和笔记，当前素材包没有字体文件。公开部署、商业使用或单独提供素材下载前，请按计划用途核对相关权利和使用条款，避免把人物源数据的 CC0 标记扩展到其他内容。
