import dagre from '@dagrejs/dagre';
import {
  Background, Edge, getNodesBounds, getViewportForBounds, Handle, MarkerType, Node, NodeProps,
  PanOnScrollMode, Position, ReactFlow, ReactFlowProvider, useNodesInitialized,
  useNodesState, useReactFlow, useStore,
} from '@xyflow/react';
import { BookOpen, Code2, Maximize, Minus, Plus, Target } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Investigation, InvestigationNode, InvestigationRelationship } from '../../../shared/inspection';
import { impactTargets } from './inspection/flow_collection';

type GraphNode = Node<{
  node: InvestigationNode;
  impacted?: boolean;
  onSelect: (id: string, trigger: HTMLButtonElement) => void;
}, 'investigation'>;

const categories = {
  primary: { label: 'Primary', icon: Target, appearance: 'start' },
  influencing: { label: 'Influencing', icon: Code2, appearance: 'operation' },
  knowledge: { label: 'Knowledge', icon: BookOpen, appearance: 'retry' },
};

/** Render a report node without expanding its evidence on the canvas. */
function InvestigationCard({ data, selected }: NodeProps<GraphNode>) {
  const { node, impacted, onSelect } = data;
  const { label, icon: Icon, appearance } = categories[node.kind];
  const description = node.kind === 'primary' ? node.expectedBehavior
    : node.kind === 'influencing' ? node.responsibility : undefined;
  return (
    <>
      <Handle type="target" position={Position.Left} id="in" />
      <Handle type="target" position={Position.Right} id="right-in" />
      <button
        className={'execution-node nodrag ' + appearance + (impacted ? ' impact-target' : '')}
        type="button"
        aria-pressed={selected}
        onClick={event => onSelect(node.id, event.currentTarget)}
      >
        <span className="node-heading">
          <span className="node-icon"><Icon size={16} aria-hidden="true" /></span>
          <strong>{node.title}</strong>
        </span>
        <span className="node-category"><span>{label}</span></span>
        {(node.subheader ?? description) && <span className="node-description">{node.subheader ?? description}</span>}
        {impacted && <span className="impact-label">Potential impact</span>}
      </button>
      <Handle type="source" position={Position.Right} id="out" />
      <Handle type="source" position={Position.Left} id="left-out" />
    </>
  );
}

const nodeTypes = { investigation: InvestigationCard };
const minZoom = 0.15;
const maxZoom = 1.6;

/** Use Dagre's existing measured layout with primary nodes between implementation and knowledge. */
function layoutNodes(nodes: GraphNode[], report: Investigation) {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({ rankdir: 'LR', ranksep: 64, nodesep: 44, marginx: 20, marginy: 20 });
  for (const node of nodes) {
    graph.setNode(node.id, { width: node.measured?.width ?? 0, height: node.measured?.height ?? 0 });
  }
  for (const link of report.relationships) {
    if (link.kind === 'influence') graph.setEdge(link.source, link.target, {});
    if (link.kind === 'knowledge') graph.setEdge(link.target, link.source, {});
  }
  dagre.layout(graph);
  return nodes.map(node => {
    const { x, y, width, height } = graph.node(node.id);
    return { ...node, position: { x: x - width / 2, y: y - height / 2 } };
  });
}

const relationshipLabels: Record<InvestigationRelationship['kind'], string> = {
  influence: 'Implementation influence',
  knowledge: 'Knowledge relevance',
  implementation: 'Implementation relationship',
  relatedKnowledge: 'Related knowledge',
};

/** Show primary links by default and reveal secondary links at the selected node. */
function graphEdges(report: Investigation, selectedId?: string): Edge[] {
  return report.relationships.flatMap((link, index) => {
    const secondary = link.kind === 'implementation' || link.kind === 'relatedKnowledge';
    if (secondary && link.source !== selectedId && link.target !== selectedId) return [];
    const soft = link.kind === 'relatedKnowledge';
    const knowledge = link.kind === 'knowledge';
    const color = soft || knowledge ? '#6555a0' : '#49627f';
    return [{
      id: String(index),
      source: link.source,
      target: link.target,
      sourceHandle: knowledge ? 'left-out' : 'out',
      targetHandle: knowledge ? 'right-in' : 'in',
      type: 'smoothstep',
      label: relationshipLabels[link.kind],
      ariaLabel: link.description ?? relationshipLabels[link.kind],
      markerEnd: soft ? undefined : { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: 1.8, strokeDasharray: soft ? '6 4' : undefined },
      focusable: false,
    }];
  });
}

function Graph({ report, selectedId, onSelect }: {
  report: Investigation;
  selectedId?: string;
  onSelect: (id: string, trigger: HTMLButtonElement) => void;
}) {
  // DOM reference used to measure the available graph canvas size.
  const canvas = useRef<HTMLDivElement>(null);

  // Prevent repeated automatic layout after the initial positioning.
  const [layoutReady, setLayoutReady] = useState(false);

  // React Flow manages the graph nodes and their internal changes.
  // Initial positions are placeholders until Dagre calculates the layout.
  const [nodes, setNodes, onNodesChange] = useNodesState<GraphNode>(
    report.nodes.map((node) => ({
      id: node.id,
      type: 'investigation',
      data: {
        node,
        onSelect,
      },
      position: { x: 0, y: 0 },
    })),
  );

  // Becomes true once React Flow has measured all registered nodes.
  const initialized = useNodesInitialized();

  // React Flow functions for positioning and navigating the canvas.
  const { fitView, getNodes, setViewport, zoomIn, zoomOut } = useReactFlow<GraphNode>();

  // Subscribe to the current zoom level for the toolbar percentage.
  const zoom = useStore((state) => state.transform[2]);

  // Refresh visible relationships when selection changes.
  const edges = useMemo(() => graphEdges(report, selectedId), [report, selectedId]);
  const impacted = useMemo(() => impactTargets(report, selectedId), [report, selectedId]);
  // Selection changes styling only. Keep the measured layout and viewport in place.
  const visibleNodes = useMemo(() => nodes.map(node => ({
    ...node,
    selected: node.id === selectedId,
    data: { ...node.data, impacted: impacted.has(node.id) },
  })), [nodes, selectedId, impacted]);

  /**
   * INITIAL GRAPH LAYOUT
   *
   * useLayoutEffect runs after DOM layout but before the browser paints.
   * This lets us position measured cards before showing the finished graph.
   */
  useLayoutEffect(() => {
    // Wait for node measurements and a valid canvas before positioning.
    if (!initialized || layoutReady || !canvas.current) return;

    const { clientWidth: width, clientHeight: height } = canvas.current;

    // Calculate node positions and the bounding box of the complete graph.
    const positioned = layoutNodes(getNodes(), report);
    const bounds = getNodesBounds(positioned);

    // Viewport that would fit the entire graph inside the canvas.
    const viewport = getViewportForBounds(
      bounds, width, height, minZoom, 1, 0.12,
    );

    // Prefer opening on the selected node if fitting the whole graph
    // would make investigation cards too small to read.
    const focus = positioned.find((node) => node.id === selectedId) ?? positioned[0];
    const focusWidth = focus.measured?.width ?? 340;
    const wideCanvas = width >= 700;

    // Wide screens use a fixed readable zoom.
    // Narrow screens adapt zoom to the focused card's width.
    const readableZoom = wideCanvas
      ? 0.86
      : Math.min(1, Math.max(0.76, (width - 30) / focusWidth));

    // Calculate viewport offsets to position the focused node.
    const centerX = width / 2 - (focus.position.x + focusWidth / 2) * readableZoom;
    const centerY = height * 0.35 -
      (focus.position.y + (focus.measured?.height ?? 0) / 2) * readableZoom;

    // Apply the calculated node positions.
    setNodes(positioned);

    // Fit the graph when it remains readable; otherwise use a closer view.
    void setViewport(viewport.zoom >= readableZoom ? viewport : {
      x: Math.min(24 - bounds.x * readableZoom, centerX),
      y: wideCanvas
        ? (height - bounds.height * readableZoom) / 2 - bounds.y * readableZoom
        : centerY,
      zoom: readableZoom,
    });

    // Mark layout complete so the graph can become visible.
    setLayoutReady(true);
  }, [report, getNodes, initialized, layoutReady, selectedId, setNodes, setViewport]);

  return (
    <div ref={canvas} className={`graph-canvas ${layoutReady ? 'graph-ready' : ''}`}>

      {/* ===== GRAPH CANVAS: Interactive investigation map ===== */}
      <ReactFlow
        aria-label={`${report.investigation.name} investigation map`}
        nodes={visibleNodes}
        edges={edges}
        onNodesChange={onNodesChange}
        nodeTypes={nodeTypes}

        // Disable graph editing; FlowLens is currently an inspection viewer.
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        elementsSelectable={false}
        edgesReconnectable={false}
        deleteKeyCode={null}

        // NAVIGATION: Scroll/pan the canvas without modifying the graph.
        panOnScroll
        panOnScrollMode={PanOnScrollMode.Free}
        zoomOnDoubleClick={false}
        minZoom={minZoom}
        maxZoom={maxZoom}
        proOptions={{ hideAttribution: true }}
      >
        {/* CANVAS BACKGROUND: Dotted grid behind investigation nodes */}
        <Background color="#c5d0df" gap={19} size={1.25} />
      </ReactFlow>

      {/* ===== BOTTOM GRAPH TOOLBAR: Zoom and fit controls ===== */}
      <div className="graph-toolbar" role="group" aria-label="Graph controls">

        {/* ZOOM CONTROLS: Zoom out, current percentage, zoom in */}
        <div className="zoom-controls">
          <button
            type="button"
            title="Zoom out"
            aria-label="Zoom out"
            disabled={zoom <= minZoom}
            onClick={() => void zoomOut({ duration: 160 })}
          >
            <Minus size={15} aria-hidden="true" />
          </button>

          {/* CURRENT ZOOM: Percentage displayed between zoom buttons */}
          <span aria-label="Zoom level">{Math.round(zoom * 100)}%</span>

          <button
            type="button"
            title="Zoom in"
            aria-label="Zoom in"
            disabled={zoom >= maxZoom}
            onClick={() => void zoomIn({ duration: 160 })}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        </div>

        {/* FIT BUTTON: Zoom out or in to display the complete investigation map */}
        <button
          className="fit-control"
          type="button"
          title="Fit graph"
          aria-label="Fit graph"
          onClick={() => void fitView({
            duration: 230,
            padding: 0.16,
            maxZoom: 1,
          })}
        >
          <Maximize size={14} aria-hidden="true" /> Fit
        </button>
      </div>

      {/* NAVIGATION HINT: Explains how to move around the graph */}
      <span className="pan-hint">Drag to pan</span>
    </div>
  );
}

/** Reuse the canvas provider. The parent keys this component by saved investigation ID. */
export function FlowDiagram(props: Parameters<typeof Graph>[0]) {
  return (
    <ReactFlowProvider>
      <Graph {...props} />
    </ReactFlowProvider>
  );
}
