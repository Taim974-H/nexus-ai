"""
Knowledge Graph Service — Builds and queries the organizational knowledge graph
using NetworkX. Produces graph data for visualization.
"""
import networkx as nx
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from database.db import Person, Team, Message, MessageRecipient, KnowledgeEntry
from agents.memory import extract_topics


class KnowledgeGraphService:
    """
    Builds a multi-layer graph of organizational knowledge:
      - People nodes (connected by communication)
      - Team nodes (grouping people)
      - Topic nodes (extracted from messages)
      - Decision nodes (key decisions made)
    """

    def __init__(self, db: Session):
        self.db = db
        self.graph = nx.DiGraph()

    def build_full_graph(self) -> nx.DiGraph:
        """Build the complete organizational knowledge graph."""
        self.graph.clear()
        self._add_people_and_teams()
        self._add_communication_edges()
        self._add_topics_and_knowledge()
        return self.graph

    def _add_people_and_teams(self):
        """Add person and team nodes."""
        teams = self.db.query(Team).all()
        people = self.db.query(Person).all()

        for team in teams:
            self.graph.add_node(
                f"team_{team.id}",
                label=team.name,
                type="team",
                group=team.name,
                color=team.color,
                size=2.0,
                metadata={"description": team.description}
            )

        for person in people:
            self.graph.add_node(
                f"person_{person.id}",
                label=person.name,
                type="person",
                group=person.team,
                color=person.avatar_color,
                size=1.0,
                metadata={"role": person.role, "email": person.email}
            )
            # Link person to team
            team = self.db.query(Team).filter(Team.name == person.team).first()
            if team:
                self.graph.add_edge(
                    f"person_{person.id}",
                    f"team_{team.id}",
                    weight=0.5,
                    type="belongs_to",
                    label="member of"
                )

    def _add_communication_edges(self):
        """Add weighted edges between people based on communication."""
        messages = self.db.query(Message).all()
        edge_weights: Dict[tuple, int] = {}

        for msg in messages:
            recipients = self.db.query(MessageRecipient).filter(
                MessageRecipient.message_id == msg.id
            ).all()
            for r in recipients:
                key = (f"person_{msg.sender_id}", f"person_{r.person_id}")
                edge_weights[key] = edge_weights.get(key, 0) + 1

        for (src, tgt), weight in edge_weights.items():
            if self.graph.has_node(src) and self.graph.has_node(tgt):
                self.graph.add_edge(
                    src, tgt,
                    weight=weight,
                    type="communicates",
                    label=f"{weight} msgs"
                )

    def _add_topics_and_knowledge(self):
        """Add topic and knowledge nodes."""
        # Collect all topics
        topic_set = set()
        messages = self.db.query(Message).all()
        for msg in messages:
            for t in (msg.topics or []):
                topic_set.add(t)

        topic_colors = {
            "engineering": "#3b82f6", "product": "#8b5cf6",
            "sales": "#10b981", "marketing": "#f59e0b",
            "operations": "#6b7280", "hr": "#ec4899",
            "finance": "#14b8a6", "strategy": "#f97316",
            "general": "#94a3b8"
        }

        for topic in topic_set:
            self.graph.add_node(
                f"topic_{topic}",
                label=topic.capitalize(),
                type="topic",
                group="topics",
                color=topic_colors.get(topic, "#94a3b8"),
                size=1.5,
                metadata={}
            )

        # Connect people to topics they discuss
        person_topics: Dict[str, Dict[str, int]] = {}
        for msg in messages:
            pid = f"person_{msg.sender_id}"
            for t in (msg.topics or []):
                if pid not in person_topics:
                    person_topics[pid] = {}
                person_topics[pid][t] = person_topics[pid].get(t, 0) + 1

        for pid, topics in person_topics.items():
            for topic, count in topics.items():
                tid = f"topic_{topic}"
                if self.graph.has_node(pid) and self.graph.has_node(tid):
                    self.graph.add_edge(
                        pid, tid,
                        weight=count,
                        type="discusses",
                        label=f"{count}×"
                    )

        # Add knowledge/decision nodes
        entries = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.status == "active",
            KnowledgeEntry.category == "decision"
        ).all()

        for entry in entries:
            node_id = f"decision_{entry.id}"
            self.graph.add_node(
                node_id,
                label=entry.title[:40],
                type="decision",
                group="decisions",
                color="#ef4444",
                size=1.2,
                metadata={
                    "content": entry.content[:100],
                    "version": entry.version,
                    "category": entry.category
                }
            )
            # Link to creator
            if entry.created_by:
                pid = f"person_{entry.created_by}"
                if self.graph.has_node(pid):
                    self.graph.add_edge(
                        pid, node_id,
                        weight=1,
                        type="created",
                        label="decided"
                    )
            # Link to topics
            for tag in (entry.tags or []):
                tid = f"topic_{tag}"
                if self.graph.has_node(tid):
                    self.graph.add_edge(
                        node_id, tid,
                        weight=1,
                        type="about",
                        label="about"
                    )

    def to_json(self) -> Dict[str, Any]:
        """Export graph to JSON format for frontend visualization."""
        self.build_full_graph()

        nodes = []
        for node_id, data in self.graph.nodes(data=True):
            nodes.append({
                "id": node_id,
                "label": data.get("label", node_id),
                "type": data.get("type", "unknown"),
                "group": data.get("group", ""),
                "size": data.get("size", 1.0),
                "color": data.get("color", "#6366f1"),
                "metadata": data.get("metadata", {})
            })

        edges = []
        for src, tgt, data in self.graph.edges(data=True):
            edges.append({
                "source": src,
                "target": tgt,
                "weight": data.get("weight", 1),
                "label": data.get("label", ""),
                "type": data.get("type", "unknown")
            })

        return {"nodes": nodes, "edges": edges}

    def get_stakeholder_map(self) -> Dict[str, Any]:
        """
        Generate stakeholder map — who influences whom,
        key connectors (highest betweenness centrality).
        """
        self.build_full_graph()

        # Filter to person-only subgraph for centrality
        person_nodes = [n for n in self.graph.nodes if n.startswith("person_")]
        subgraph = self.graph.subgraph(person_nodes).copy()

        # Compute centrality
        if len(subgraph.nodes) > 1:
            betweenness = nx.betweenness_centrality(subgraph)
            degree = dict(subgraph.degree())
            in_degree = dict(subgraph.in_degree())
            out_degree = dict(subgraph.out_degree())
        else:
            betweenness = {n: 0 for n in subgraph.nodes}
            degree = {n: 0 for n in subgraph.nodes}
            in_degree = {n: 0 for n in subgraph.nodes}
            out_degree = {n: 0 for n in subgraph.nodes}

        stakeholders = []
        for node_id in person_nodes:
            data = self.graph.nodes[node_id]
            person_id = int(node_id.replace("person_", ""))
            person = self.db.query(Person).filter(Person.id == person_id).first()

            stakeholders.append({
                "id": node_id,
                "name": data.get("label", ""),
                "role": person.role if person else "",
                "team": data.get("group", ""),
                "betweenness": round(betweenness.get(node_id, 0), 4),
                "degree": degree.get(node_id, 0),
                "in_degree": in_degree.get(node_id, 0),
                "out_degree": out_degree.get(node_id, 0),
                "influence_score": round(
                    betweenness.get(node_id, 0) * 0.6 +
                    min(degree.get(node_id, 0) / 10, 1) * 0.4,
                    3
                )
            })

        stakeholders.sort(key=lambda x: x["influence_score"], reverse=True)

        return {
            "stakeholders": stakeholders,
            "total_people": len(person_nodes),
            "total_connections": subgraph.number_of_edges(),
            "key_connectors": [s["name"] for s in stakeholders[:3]],
        }

    def get_communication_flow(self) -> Dict[str, Any]:
        """
        Analyze communication flow between teams.
        Returns team-level flow data for visualization.
        """
        self.build_full_graph()

        team_flow: Dict[tuple, int] = {}
        team_internal: Dict[str, int] = {}

        messages = self.db.query(Message).all()
        for msg in messages:
            sender = self.db.query(Person).filter(Person.id == msg.sender_id).first()
            if not sender:
                continue

            recipients = self.db.query(MessageRecipient).filter(
                MessageRecipient.message_id == msg.id
            ).all()

            for r in recipients:
                recv = self.db.query(Person).filter(Person.id == r.person_id).first()
                if not recv:
                    continue

                if sender.team == recv.team:
                    team_internal[sender.team] = team_internal.get(sender.team, 0) + 1
                else:
                    key = (sender.team, recv.team)
                    team_flow[key] = team_flow.get(key, 0) + 1

        flows = [{
            "source": src,
            "target": tgt,
            "volume": vol
        } for (src, tgt), vol in sorted(team_flow.items(), key=lambda x: x[1], reverse=True)]

        internal = [{
            "team": team,
            "volume": vol
        } for team, vol in sorted(team_internal.items(), key=lambda x: x[1], reverse=True)]

        return {
            "cross_team_flows": flows,
            "internal_communication": internal,
            "total_cross_team": sum(f["volume"] for f in flows),
            "total_internal": sum(i["volume"] for i in internal)
        }
