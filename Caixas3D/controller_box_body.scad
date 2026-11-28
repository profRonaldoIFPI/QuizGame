// Corpo da caixa controladora com frente inclinada a 45° para o anel de LEDs:
// - Apoios frontais do Arduino com pinos macho passantes e apoios traseiros para parafuso
// - Paredes de 3,0 mm e torres dos parafusos arredondadas com 20 mm perto da tampa nascendo em cone
// - 2 conectores P10 laterais centralizados na porção traseira entre os pilares

/* [Dimensões da Caixa] */
// Largura externa da caixa (eixo X, entre os dois P10 laterais) (mm)
box_width = 116;
// Profundidade externa da base em Z=0 (eixo Y) (mm)
box_depth_bottom = 104;
// Altura externa do corpo (38 mm + 6 mm da tampa = 44 mm totais) (mm)
body_height = 38;
// Ângulo da parede frontal inclinada (-Y) em graus
front_slope_angle = 45;
// Espessura das paredes laterais e traseira (mm)
wall_thickness = 2.5;
// Espessura perpendicular da parede frontal inclinada (5,2 mm deixa 2,0 mm atrás do baixo relevo de 3,2 mm) (mm)
front_wall_thickness = 5.2;
// Espessura do fundo (mm)
floor_thickness = 2.5;
// Raio externo dos cantos (igual à caixa dos botões) (mm)
outer_corner_radius = 10;
// Raio do arredondamento das quinas da face inferior (igual ao topo da tampa) (mm)
bottom_fillet_radius = 2.5;
// Espessura de referência da tampa inclinada (alinha os furos frontais com o topo da tampa) (mm)
lid_thickness_ref = 3.0;

/* [Torres dos Parafusos da Tampa (20 mm no topo em cone)] */
// Distância do centro do parafuso até as bordas superiores da tampa (mm)
screw_corner_inset = 10;
// Parede ao redor dos furos de parafuso de 4 mm (3 mm -> diâmetro externo de 10 mm) (mm)
screw_boss_wall = 3.0;
// Diâmetro dos furos dos parafusos (mm)
screw_hole_diameter = 2.5;
// Profundidade dos furos a partir do topo (igual à caixa dos botões) (mm)
screw_hole_depth = 10.0;
// Altura total da torre cônica perto da tampa (mm)
screw_boss_height = 20.0;
// Altura da parte cilíndrica reta superior que envolve o furo de 10 mm (mm)
screw_boss_straight_height = 11.0;

/* [Anel de LEDs na Parede Frontal 45° (-Y)] */
// Diâmetro externo do alojamento (32,0 mm + 0,6 mm de folga FDM) (mm)
ring_outer_diameter = 32.6;
// Diâmetro da ilha central elevada (18,0 mm - 0,6 mm de folga FDM) (mm)
ring_inner_diameter = 17.4;
// Profundidade do baixo relevo (3,2 mm = 1,6 mm PCB + 1,6 mm LEDs 5050, montagem rente) (mm)
ring_recess_depth = 3.2;
// Largura do rasgo interno para passagem dos fios do anel (5V/GND/DIN) (mm)
ring_wire_slot_width = 6.0;
// Abertura radial do rasgo de fios no canal do anel (mm)
ring_wire_slot_height = 4.0;

/* [Arduino Uno R3 (USB traseira + pinos macho frontais)] */
// Comprimento da placa Arduino Uno R3 (mm)
arduino_pcb_length = 68.6;
// Largura da placa Arduino Uno R3 (mm)
arduino_pcb_width = 53.3;
// Espessura da placa PCB (mm)
arduino_pcb_thickness = 1.6;
// Altura da base de apoio do Arduino acima do fundo interno (mm)
arduino_standoff_height = 5.0;
// Diâmetro externo dos apoios do Arduino (mm)
arduino_standoff_diameter = 5.5;
// Diâmetro do furo piloto nos 2 apoios traseiros (mm)
arduino_standoff_hole_diameter = 2;
// Diâmetro dos 2 pinos macho frontais (lado do anel de LEDs, passam pelo furo Ø 3,2 mm da placa) (mm)
arduino_pin_diameter = 2.8;
// Altura total dos pinos macho acima da base de 5 mm (3,5 mm atravessa a placa de 1,6 mm + 1,9 mm) (mm)
arduino_pin_height = 3.5;
// Chanfro cônico na ponta dos pinos macho para facilitar o encaixe (mm)
arduino_pin_tip_chamfer = 0.8;
// Folga entre a borda traseira da PCB e a parede interna +Y (mm)
arduino_rear_gap = 3.5;

/* [Recorte USB-B na Parede Traseira (+Y)] */
// Deslocamento X do centro da porta USB-B em relação ao centro da PCB (38,1 - 53,3/2) (mm)
usb_center_offset_x = 11.45;
// Altura da carcaça metálica USB-B acima da PCB (mm)
usb_shell_height = 10.9;
// Largura da janela USB-B (mm)
usb_cutout_width = 14.0;
// Altura da janela USB-B (mm)
usb_cutout_height = 13.0;
// Raio dos cantos da janela USB-B (mm)
usb_cutout_corner_radius = 1.0;

/* [2 Conectores P10 Fêmea Laterais (-X e +X, porção traseira)] */
// Diâmetro dos furos P10 (rosca 9,5 mm + 0,3 mm folga FDM) (mm)
jack_hole_diameter = 9.8;
// Posição Y dos furos P10 (centralizado entre as torres frontais Y=-1 e traseiras Y=+42 -> Y=+20,5) (mm)
jack_hole_y = 20.5;
// Altura Z do centro dos furos P10 (19 mm = centralizado verticalmente na parede de 38 mm) (mm)
jack_hole_z = 19.0;

/* [Qualidade da Malha] */
$fn = 64;

/* [Geometria Derivada] */
slope_run = body_height / tan(front_slope_angle);
box_depth_top = box_depth_bottom - slope_run;    // 66 mm no padrão
y_rear_outer = box_depth_bottom / 2;             // +52 mm
y_front_bot = -box_depth_bottom / 2;             // -52 mm
y_front_top = y_front_bot + slope_run;           // -14 mm
y_top_center = (y_front_top + y_rear_outer) / 2; // +19 mm
y_lid_top_front = y_front_top + lid_thickness_ref / tan(front_slope_angle); // -8 mm
y_screw_front = y_lid_top_front + screw_corner_inset; // +2 mm
y_screw_rear = y_rear_outer - screw_corner_inset;     // +42 mm
// Centro do anel de LEDs considerando a altura total da frente (corpo + tampa = 44 mm)
ring_center_z = (body_height + lid_thickness_ref) / 2;              // 22 mm
ring_center_y = y_front_bot + ring_center_z / tan(front_slope_angle); // -30 mm

function ctrl_box_width() = box_width;
function ctrl_box_depth_bottom() = box_depth_bottom;
function ctrl_box_depth_top() = box_depth_top;
function ctrl_lid_center_y() = y_top_center;
function ctrl_body_height() = body_height;
function ctrl_front_slope_angle() = front_slope_angle;
function ctrl_wall_thickness() = wall_thickness;
function ctrl_floor_thickness() = floor_thickness;
function ctrl_arduino_rear_gap() = arduino_rear_gap;
function ctrl_arduino_standoff_height() = arduino_standoff_height;
function ctrl_arduino_pcb_length() = arduino_pcb_length;
function ctrl_arduino_pcb_width() = arduino_pcb_width;
function ctrl_arduino_pcb_thickness() = arduino_pcb_thickness;
function ctrl_jack_hole_y() = jack_hole_y;
function ctrl_jack_hole_z() = jack_hole_z;
function ctrl_ring_center_y() = ring_center_y;
function ctrl_ring_center_z() = ring_center_z;
function ctrl_ring_recess_depth() = ring_recess_depth;
function ctrl_y_screw_front() = y_screw_front;
function ctrl_y_screw_rear() = y_screw_rear;

// Coordenadas oficiais dos 4 furos do Arduino Uno R3 [u (da borda USB), v (da borda Power/DC)]
arduino_rear_holes_uv = [
    [14.0, 50.8],
    [15.2,  2.5]
];
arduino_front_holes_uv = [
    [66.0, 35.6],
    [66.0,  7.6]
];

function arduino_hole_xy(uv) = [
    uv[1] - arduino_pcb_width / 2,
    (y_rear_outer - wall_thickness - arduino_rear_gap) - uv[0]
];

module rounded_rect(w, d, r) {
    dx = w / 2 - r;
    dy = d / 2 - r;
    hull() {
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * dx, sy * dy])
                circle(r = r);
        }
    }
}

module bottom_fillet_torus() {
    r = outer_corner_radius;
    f = bottom_fillet_radius;

    rotate_extrude(angle = 360)
        union() {
            translate([0, -f])
                square([r - f, 2 * f]);
            translate([r - f, 0])
                circle(r = f);
        }
}

module outer_sloped_shell() {
    if (bottom_fillet_radius > 0) {
        dx = box_width / 2 - outer_corner_radius;
        dy_rear = y_rear_outer - outer_corner_radius;
        // Centro Y do raio inferior frontal tangente simultaneamente a Z=0 e ao plano frontal de 45°
        y_front_bot_tangent = y_front_bot + bottom_fillet_radius * (1 + cos(front_slope_angle)) / sin(front_slope_angle);
        dy_front_bot = y_front_bot_tangent + (outer_corner_radius - bottom_fillet_radius);

        hull() {
            for (sx = [-1, 1]) {
                translate([sx * dx, dy_rear, bottom_fillet_radius])
                    bottom_fillet_torus();
                translate([sx * dx, dy_front_bot, bottom_fillet_radius])
                    bottom_fillet_torus();
            }
            translate([0, y_top_center, body_height - 0.01])
                linear_extrude(height = 0.01)
                    rounded_rect(box_width, box_depth_top, outer_corner_radius);
        }
    } else {
        hull() {
            linear_extrude(height = 0.01)
                rounded_rect(box_width, box_depth_bottom, outer_corner_radius);
            translate([0, y_top_center, body_height - 0.01])
                linear_extrude(height = 0.01)
                    rounded_rect(box_width, box_depth_top, outer_corner_radius);
        }
    }
}

module inner_sloped_cavity() {
    inner_r = max(1, outer_corner_radius - wall_thickness);
    iw = box_width - 2 * wall_thickness;
    y_in_rear = y_rear_outer - wall_thickness;
    front_y_shift = front_wall_thickness / sin(front_slope_angle);

    z0 = floor_thickness;
    y_in_f0 = y_front_bot + z0 / tan(front_slope_angle) + front_y_shift;
    d0 = y_in_rear - y_in_f0;
    yc0 = (y_in_f0 + y_in_rear) / 2;

    z1 = body_height + 1.0;
    y_in_f1 = y_front_bot + z1 / tan(front_slope_angle) + front_y_shift;
    d1 = y_in_rear - y_in_f1;
    yc1 = (y_in_f1 + y_in_rear) / 2;

    hull() {
        translate([0, yc0, z0])
            linear_extrude(height = 0.01)
                rounded_rect(iw, d0, inner_r);
        translate([0, yc1, z1])
            linear_extrude(height = 0.01)
                rounded_rect(iw, d1, inner_r);
    }
}

module corner_screw_bosses() {
    sx_off = box_width / 2 - screw_corner_inset;
    boss_d = screw_hole_diameter + 2 * screw_boss_wall;
    z_bot = body_height - screw_boss_height;
    z_mid = body_height - screw_boss_straight_height;

    intersection() {
        outer_sloped_shell();
        union() {
            for (sx = [-1, 1]) {
                x_sc = sx * sx_off;

                // Torres traseiras: cilíndricas arredondadas no topo + cone com ponta no canto das paredes
                hull() {
                    translate([x_sc, y_screw_rear, z_mid])
                        cylinder(h = 0.05, d = boss_d);
                    translate([sx * (box_width / 2 - 2.0), y_rear_outer - 2.0, z_mid])
                        cylinder(h = 0.05, d = 3.0);
                    translate([sx * (box_width / 2 - 2.5), y_rear_outer - 2.5, z_bot])
                        cylinder(h = 0.1, d = 1.0);
                }
                hull() {
                    translate([x_sc, y_screw_rear, z_mid - 0.02])
                        cylinder(h = screw_boss_straight_height + 0.02, d = boss_d);
                    translate([sx * (box_width / 2 - 2.0), y_rear_outer - 2.0, z_mid - 0.02])
                        cylinder(h = screw_boss_straight_height + 0.02, d = 3.0);
                }

                // Torres frontais: cilíndricas arredondadas no topo + cone com ponta na parede lateral
                hull() {
                    translate([x_sc, y_screw_front, z_mid])
                        cylinder(h = 0.05, d = boss_d);
                    translate([sx * (box_width / 2 - 0.5), y_screw_front, z_mid])
                        cylinder(h = 0.05, d = 4.0);
                    translate([sx * (box_width / 2 - 0.5), y_screw_front, z_bot])
                        cylinder(h = 0.1, d = 1.0);
                }
                hull() {
                    translate([x_sc, y_screw_front, z_mid - 0.02])
                        cylinder(h = screw_boss_straight_height + 0.02, d = boss_d);
                    translate([sx * (box_width / 2 - 0.5), y_screw_front, z_mid - 0.02])
                        cylinder(h = screw_boss_straight_height + 0.02, d = 4.0);
                }
            }
        }
    }
}

module arduino_standoffs() {
    // 2 apoios traseiros (lado USB) com furo piloto para parafuso
    for (uv = arduino_rear_holes_uv) {
        pos = arduino_hole_xy(uv);
        translate([pos[0], pos[1], floor_thickness - 0.1])
            difference() {
                cylinder(h = arduino_standoff_height + 0.1, d = arduino_standoff_diameter);
                translate([0, 0, 0.5])
                    cylinder(h = arduino_standoff_height + 0.5, d = arduino_standoff_hole_diameter);
            }
    }

    // 2 apoios frontais (lado do anel de LEDs) com pino macho passante e ponta chanfrada
    for (uv = arduino_front_holes_uv) {
        pos = arduino_hole_xy(uv);
        translate([pos[0], pos[1], floor_thickness - 0.1]) {
            cylinder(h = arduino_standoff_height + 0.1, d = arduino_standoff_diameter);
            translate([0, 0, arduino_standoff_height + 0.05]) {
                pin_body_h = max(0.5, arduino_pin_height - arduino_pin_tip_chamfer);
                cylinder(h = pin_body_h + 0.05, d = arduino_pin_diameter);
                translate([0, 0, pin_body_h + 0.05])
                    cylinder(
                        h = arduino_pin_tip_chamfer,
                        d1 = arduino_pin_diameter,
                        d2 = max(0.8, arduino_pin_diameter - 2 * arduino_pin_tip_chamfer)
                    );
            }
        }
    }
}

module front_led_ring_recess() {
    r_mid = (ring_outer_diameter + ring_inner_diameter) / 4;
    slot_dx = max(0, (ring_wire_slot_width - ring_wire_slot_height) / 2);

    translate([0, ring_center_y, ring_center_z])
        rotate([front_slope_angle, 0, 0]) {
            // Baixo relevo anelar rente à face inclinada (ilha central elevada)
            translate([0, 0, -ring_recess_depth])
                difference() {
                    cylinder(h = ring_recess_depth + 1.5, d = ring_outer_diameter);
                    translate([0, 0, -0.5])
                        cylinder(h = ring_recess_depth + 2.5, d = ring_inner_diameter);
                }

            // Rasgo passante no canal do anel para entrada dos fios (5V/GND/DIN)
            translate([0, r_mid, -(front_wall_thickness + 2)])
                linear_extrude(height = front_wall_thickness + 3.5)
                    hull() {
                        translate([-slot_dx, 0])
                            circle(d = ring_wire_slot_height);
                        translate([slot_dx, 0])
                            circle(d = ring_wire_slot_height);
                    }
        }
}

module usb_cutout() {
    usb_z = floor_thickness + arduino_standoff_height + arduino_pcb_thickness + usb_shell_height / 2;

    translate([usb_center_offset_x, y_rear_outer + 1, usb_z])
        rotate([90, 0, 0])
            linear_extrude(height = wall_thickness + 2)
                rounded_rect(usb_cutout_width, usb_cutout_height, usb_cutout_corner_radius);
}

module side_p10_holes() {
    // Furo esquerdo (-X)
    translate([-box_width / 2 - 1, jack_hole_y, jack_hole_z])
        rotate([0, 90, 0])
            cylinder(h = wall_thickness + 2, d = jack_hole_diameter);

    // Furo direito (+X)
    translate([box_width / 2 - wall_thickness - 1, jack_hole_y, jack_hole_z])
        rotate([0, 90, 0])
            cylinder(h = wall_thickness + 2, d = jack_hole_diameter);
}

module controller_box_body() {
    sx_off = box_width / 2 - screw_corner_inset;
    y_screws = [y_screw_front, y_screw_rear];

    difference() {
        union() {
            // Casca inclinada externa menos cavidade interna
            difference() {
                outer_sloped_shell();
                inner_sloped_cavity();
            }

            // 4 torres arredondadas de 20 mm nos cantos superiores nascendo de um cone
            corner_screw_bosses();

            // Apoios traseiros (parafuso) + pinos macho frontais do Arduino Uno R3
            arduino_standoffs();
        }

        // 4 furos de parafuso nos cantos superiores
        for (sx = [-1, 1], y_sc = y_screws) {
            translate([sx * sx_off, y_sc, body_height - screw_hole_depth])
                cylinder(h = screw_hole_depth + 1, d = screw_hole_diameter);
        }

        // Baixo relevo e passagem de fios do anel de LEDs na parede frontal 45°
        front_led_ring_recess();

        // Janela traseira para porta USB-B do Arduino (+Y)
        usb_cutout();

        // 2 furos laterais para conectores P10 fêmea (-X e +X)
        side_p10_holes();
    }
}

controller_box_body();
