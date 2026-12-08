/**
 * 侧栏面板图标：一块画布。
 *
 * 这个组件只负责图标本身。`sidebar.panellist` 那条注册以前挂的是整页 `App`，
 * 宿主把注册的组件当成 16px 的图标来画 —— 结果整个页面被塞进一个字形格里。
 * 页面归 `main`，设置内容归 `settings.section`，侧栏这一行只要一个图形。
 *
 * 画法照宿主的行图标：24 格、1.6 描边、跟着 `currentColor`、尺寸由宿主给。
 *
 * @module dsh-ai-video-canvas/client/PanelIcon
 */
import type { ReactNode } from 'react'

/** 宿主通过插槽给的图标属性。 */
export interface CanvasPanelIconProps {
  /** 宿主要求的方形边长（宽栏 16、收起栏 18）。 */
  size?: number | undefined
  /** 这一页是不是当前页；图形本身不区分选中态，宿主会给整行上色。 */
  active?: boolean | undefined
}

/**
 * 画布图标：一块横向的圆角画布，中间一个实心点。
 * @param props - 宿主给的尺寸。
 * @returns 单色描边图标。
 */
export function CanvasPanelIcon(props: CanvasPanelIconProps): ReactNode {
  const edge = typeof props.size === 'number' && props.size > 0 ? props.size : 16
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={edge}
      height={edge}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.6" y="5" width="16.8" height="14" rx="4" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  )
}
