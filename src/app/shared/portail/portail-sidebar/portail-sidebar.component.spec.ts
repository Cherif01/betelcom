import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PortailSidebarComponent } from './portail-sidebar.component';

describe('PortailSidebarComponent', () => {
  let component: PortailSidebarComponent;
  let fixture: ComponentFixture<PortailSidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PortailSidebarComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PortailSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
