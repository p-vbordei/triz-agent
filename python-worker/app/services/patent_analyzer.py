"""
Patent Analyzer Service
Analyzes patents for TRIZ principles and innovations
"""

import re
import logging
from typing import Dict, Any, List, Optional
from app.services.knowledge_extractor import KnowledgeExtractor

logger = logging.getLogger(__name__)

class PatentAnalyzer:
    """Analyze patents for TRIZ principles and technical innovations"""
    
    def __init__(self):
        """Initialize patent analyzer"""
        self.knowledge_extractor = KnowledgeExtractor()
    
    async def analyze(
        self,
        patent_text: str,
        extract_principles: bool = True,
        extract_materials: bool = True
    ) -> Dict[str, Any]:
        """
        Analyze patent text
        
        Args:
            patent_text: Patent text content
            extract_principles: Whether to extract TRIZ principles
            extract_materials: Whether to extract materials
            
        Returns:
            Analysis results
        """
        analysis = {}
        
        # Extract basic patent information
        analysis["basic_info"] = self._extract_basic_info(patent_text)
        
        # Extract technical field
        analysis["technical_field"] = self._extract_technical_field(patent_text)
        
        # Extract claims
        analysis["claims"] = self._extract_claims(patent_text)
        
        # Extract TRIZ principles if requested
        if extract_principles:
            principles_data = await self.knowledge_extractor.extract(patent_text, "principles")
            analysis["principles"] = principles_data
            
            # Map to specific TRIZ principles
            analysis["triz_mapping"] = self._map_to_triz_principles(patent_text)
        
        # Extract materials if requested
        if extract_materials:
            materials_data = await self.knowledge_extractor.extract(patent_text, "materials")
            analysis["materials"] = materials_data
        
        # Extract innovation indicators
        analysis["innovation_score"] = self._calculate_innovation_score(patent_text)
        
        # Extract problem-solution pairs
        analysis["problem_solution"] = self._extract_problem_solution_pairs(patent_text)
        
        # Identify potential contradictions
        contradictions = await self.knowledge_extractor.extract(patent_text, "contradictions")
        analysis["contradictions"] = contradictions
        
        return analysis
    
    def _extract_basic_info(self, text: str) -> Dict[str, Any]:
        """
        Extract basic patent information
        
        Args:
            text: Patent text
            
        Returns:
            Basic info dictionary
        """
        info = {}
        
        # Extract patent number
        patent_pattern = r"(?:US|EP|WO|CN|JP)[\s]?[\d,]+[\s]?[A-Z]?\d?"
        patent_match = re.search(patent_pattern, text)
        if patent_match:
            info["patent_number"] = patent_match.group(0)
        
        # Extract filing date
        date_pattern = r"\b(\d{4}[-/]\d{1,2}[-/]\d{1,2})\b"
        date_matches = re.findall(date_pattern, text)
        if date_matches:
            info["dates"] = date_matches[:3]  # First 3 dates found
        
        # Extract inventors
        inventor_pattern = r"[Ii]nventor[s]?:?\s*([\w\s,]+)"
        inventor_match = re.search(inventor_pattern, text)
        if inventor_match:
            info["inventors"] = inventor_match.group(1).strip()
        
        # Extract assignee
        assignee_pattern = r"[Aa]ssignee:?\s*([\w\s,]+)"
        assignee_match = re.search(assignee_pattern, text)
        if assignee_match:
            info["assignee"] = assignee_match.group(1).strip()
        
        return info
    
    def _extract_technical_field(self, text: str) -> str:
        """
        Extract technical field from patent
        
        Args:
            text: Patent text
            
        Returns:
            Technical field description
        """
        # Look for technical field section
        patterns = [
            r"[Tt]echnical [Ff]ield[:\s]+(.*?)(?:\n|\.|$)",
            r"[Ff]ield of (?:the )?[Ii]nvention[:\s]+(.*?)(?:\n|\.|$)",
            r"[Bb]ackground[:\s]+(.*?)(?:\n|\.|$)"
        ]
        
        for pattern in patterns:
            match = re.search(pattern, text)
            if match:
                return match.group(1).strip()[:200]  # First 200 chars
        
        return "Not specified"
    
    def _extract_claims(self, text: str) -> List[str]:
        """
        Extract patent claims
        
        Args:
            text: Patent text
            
        Returns:
            List of claims
        """
        claims = []
        
        # Look for claims section
        if "claim" in text.lower():
            # Pattern for numbered claims
            claim_pattern = r"(\d+)\.\s+([A-Z][^.]+\.)"
            matches = re.finditer(claim_pattern, text)
            
            for match in matches:
                claim_num = match.group(1)
                claim_text = match.group(2)
                
                # Filter to actual claims (usually start with specific phrases)
                if any(phrase in claim_text.lower() for phrase in ["a method", "a system", "a device", "an apparatus", "comprising"]):
                    claims.append({
                        "number": int(claim_num),
                        "text": claim_text.strip()
                    })
        
        return claims[:20]  # Return first 20 claims
    
    def _map_to_triz_principles(self, text: str) -> List[Dict[str, Any]]:
        """
        Map patent content to TRIZ principles
        
        Args:
            text: Patent text
            
        Returns:
            List of mapped principles
        """
        mapped_principles = []
        text_lower = text.lower()
        
        # TRIZ principle mapping rules
        principle_mappings = {
            1: ["segmented", "modular", "divided", "separate parts"],
            2: ["taking out", "remove", "separate", "extract"],
            3: ["local quality", "non-uniform", "optimize locally", "different zones"],
            4: ["asymmetry", "asymmetrical", "irregular", "non-symmetrical"],
            5: ["merging", "consolidation", "combine", "integrate", "unified"],
            6: ["universality", "multi-function", "multiple purposes", "universal"],
            7: ["nesting", "nested", "telescoping", "one inside another"],
            10: ["preliminary action", "pre-", "advance", "beforehand"],
            13: ["other way round", "reverse", "invert", "opposite"],
            14: ["spheroidality", "curved", "spherical", "round", "circular"],
            15: ["dynamics", "dynamic", "adaptive", "adjustable", "flexible"],
            25: ["self-service", "self-", "automatic", "autonomous"],
            35: ["parameter changes", "phase change", "state change", "transformation"],
            40: ["composite", "composite material", "hybrid", "multi-layer"]
        }
        
        for principle_id, keywords in principle_mappings.items():
            for keyword in keywords:
                if keyword in text_lower:
                    # Find context
                    pos = text_lower.find(keyword)
                    context_start = max(0, pos - 50)
                    context_end = min(len(text), pos + len(keyword) + 50)
                    context = text[context_start:context_end]
                    
                    mapped_principles.append({
                        "principle_id": principle_id,
                        "keyword_matched": keyword,
                        "confidence": 0.8,  # Base confidence
                        "context": context.strip()
                    })
                    break  # Only one match per principle
        
        return mapped_principles
    
    def _calculate_innovation_score(self, text: str) -> Dict[str, Any]:
        """
        Calculate innovation score based on various factors
        
        Args:
            text: Patent text
            
        Returns:
            Innovation score and factors
        """
        score_factors = {
            "novelty_keywords": 0,
            "technical_complexity": 0,
            "problem_solving": 0,
            "cross_domain": 0
        }
        
        text_lower = text.lower()
        
        # Novelty keywords
        novelty_keywords = ["novel", "innovative", "breakthrough", "revolutionary", "unique", "first", "new"]
        for keyword in novelty_keywords:
            if keyword in text_lower:
                score_factors["novelty_keywords"] += 1
        
        # Technical complexity (based on technical terms)
        technical_terms = ["algorithm", "optimization", "integration", "synthesis", "analysis", "mechanism"]
        for term in technical_terms:
            if term in text_lower:
                score_factors["technical_complexity"] += 1
        
        # Problem-solving indicators
        problem_keywords = ["problem", "challenge", "issue", "limitation", "drawback"]
        solution_keywords = ["solution", "resolve", "overcome", "address", "improve"]
        score_factors["problem_solving"] = sum(1 for k in problem_keywords if k in text_lower) + \
                                          sum(1 for k in solution_keywords if k in text_lower)
        
        # Cross-domain indicators
        domain_keywords = ["adapted from", "borrowed from", "inspired by", "similar to", "analogous"]
        for keyword in domain_keywords:
            if keyword in text_lower:
                score_factors["cross_domain"] += 1
        
        # Calculate overall score (0-100)
        max_possible = 30  # Approximate maximum score
        total = sum(score_factors.values())
        overall_score = min(100, (total / max_possible) * 100)
        
        return {
            "overall_score": round(overall_score, 2),
            "factors": score_factors
        }
    
    def _extract_problem_solution_pairs(self, text: str) -> List[Dict[str, str]]:
        """
        Extract problem-solution pairs from patent
        
        Args:
            text: Patent text
            
        Returns:
            List of problem-solution pairs
        """
        pairs = []
        
        # Patterns for problem-solution relationships
        patterns = [
            r"problem[s]?\s+(?:is|are|was|were)\s+(.*?)\.\s*(?:the\s+)?solution[s]?\s+(?:is|are|was|were)\s+(.*?)\.",
            r"to\s+(?:solve|address|overcome)\s+(.*?),\s+(?:we|the\s+invention)\s+(.*?)\.",
            r"(?:limitation|drawback)[s]?\s+(?:of|in)\s+(.*?)\s+(?:is|are)\s+(?:solved|addressed)\s+by\s+(.*?)\."
        ]
        
        for pattern in patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE | re.DOTALL)
            for match in matches:
                if match.lastindex >= 2:
                    problem = match.group(1).strip()[:200]  # Limit length
                    solution = match.group(2).strip()[:200]
                    
                    pairs.append({
                        "problem": problem,
                        "solution": solution
                    })
        
        # Also look for explicit problem/solution sections
        if "problem" in text.lower() and "solution" in text.lower():
            # Extract problem section
            problem_match = re.search(r"problem[s]?[:\s]+(.*?)(?:solution|$)", text, re.IGNORECASE | re.DOTALL)
            solution_match = re.search(r"solution[s]?[:\s]+(.*?)(?:claim|embodiment|$)", text, re.IGNORECASE | re.DOTALL)
            
            if problem_match and solution_match:
                pairs.append({
                    "problem": problem_match.group(1).strip()[:300],
                    "solution": solution_match.group(1).strip()[:300]
                })
        
        return pairs[:5]  # Return up to 5 pairs