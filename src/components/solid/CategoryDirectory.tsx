import { For, Show, createEffect, createSignal } from 'solid-js'
import { withBase } from '~/config'

export interface CategoryDirNode {
  name: string
  fullPath: string
  depth: number
  count: number
  /** 浅色 / 暗色主题下该分类的强调色 */
  light: string
  dark: string
  children: CategoryDirNode[]
}

function Chevron() {
  return (
    <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
      <path
        d="M4 2.5 7.5 6 4 9.5"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  )
}

function ArrowUpRight() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  )
}

export default function CategoryDirectory(props: { nodes: CategoryDirNode[] }) {
  // 默认全部收起，点击带子分类的行展开 / 收起
  const [expanded, setExpanded] = createSignal<ReadonlySet<string>>(new Set())

  const isOpen = (path: string) => expanded().has(path)
  const toggle = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const rowStyle = (node: CategoryDirNode) => ({
    '--cat-color-light': node.light,
    '--cat-color-dark': node.dark,
  })

  const renderNode = (node: CategoryDirNode) => {
    const href = withBase(`/blogs/?category=${encodeURIComponent(node.fullPath)}`)
    const panelId = `category-children-${encodeURIComponent(node.fullPath)}`
    return (
      <div class="category-node" data-depth={node.depth} style={rowStyle(node)}>
        <Show
          when={node.children.length > 0}
          fallback={
            <a class="category-row" href={href}>
              <span class="category-row__name">
                <span class="category-row__dot" aria-hidden="true" />
                {node.name}
              </span>
              <span class="category-row__count">{node.count} 篇</span>
              <span class="category-row__arrow" aria-hidden="true">
                <ArrowUpRight />
              </span>
            </a>
          }
        >
          <div class="category-row category-row--parent" data-expanded={isOpen(node.fullPath) ? '' : undefined}>
            <button
              type="button"
              class="category-row__toggle"
              aria-expanded={isOpen(node.fullPath)}
              aria-controls={panelId}
              onClick={() => toggle(node.fullPath)}
            >
              <span class="category-row__chevron" aria-hidden="true">
                <Chevron />
              </span>
              <span class="category-row__name">
                <span class="category-row__dot" aria-hidden="true" />
                {node.name}
              </span>
              <span class="category-row__count">{node.count} 篇</span>
            </button>
            <a
              class="category-row__arrow category-row__jump"
              href={href}
              aria-label={`查看「${node.name}」分类的全部文章`}
              title={`查看「${node.name}」的全部文章`}
            >
              <ArrowUpRight />
            </a>
          </div>
          <div class="category-children" id={panelId} data-open={isOpen(node.fullPath) ? '' : undefined}>
            <div
              class="category-children__inner"
              ref={(el) => {
                createEffect(() => {
                  el.inert = !isOpen(node.fullPath)
                })
              }}
            >
              <For each={node.children}>{(child) => renderNode(child)}</For>
            </div>
          </div>
        </Show>
      </div>
    )
  }

  return <div class="category-directory__list">{props.nodes.map((node) => renderNode(node))}</div>
}
